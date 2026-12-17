"""Login, registration, recovery and tenant-aware session creation."""

from datetime import datetime, timedelta, timezone
from functools import lru_cache

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.deps import user_for_token
from app.core.security import (
    create_access_token, create_refresh_token, decode_token,
    hash_password, session_version, token_digest, verify_password,
)
from app.models import AuditLog, Invitation, Membership, Organization, Profile, User, Workspace
from app.schemas.auth import AccessResponse, AuthResponse, ProfileUpdate, RegisterRequest, UserResponse
from app.services.workspace import get_default_workspace, resolve_access

settings = get_settings()


def user_to_response(db: Session, user: User, scope: AccessResponse | None = None) -> UserResponse:
    if scope is None:
        scope, _ = _session_scope(db, user)
    profile = db.get(Profile, user.id)
    data = profile.preferences if profile else {}
    names = (user.full_name or "").split(" ", 1)
    return UserResponse(
        **scope.model_dump(),
        id=user.id,
        email=user.email,
        firstName=data.get("firstName", names[0]),
        lastName=data.get("lastName", names[1] if len(names) > 1 else ""),
        username=user.username or user.email.split("@")[0],
        company=user.company or "",
        role=user.role or "",
        avatarUrl=user.avatar_url,
        locale=user.locale or "en",
        language=user.locale or "en",
        phone=data.get("phone", ""),
        timezone=data.get("timezone", ""),
        department=data.get("department", ""),
        bio=data.get("bio", ""),
        createdAt=user.created_at.isoformat() if user.created_at else datetime.now(timezone.utc).isoformat(),
    )


def update_profile(db: Session, user: User, payload: ProfileUpdate) -> UserResponse:
    user = db.query(User).filter_by(id=user.id).with_for_update().populate_existing().one()
    patch = payload.model_dump(exclude_none=True)
    if not patch:
        return user_to_response(db, user)
    current = user_to_response(db, user)
    fields = list(patch)
    if "language" in patch:
        user.locale = patch.pop("language")
    if "role" in patch:
        user.role = patch.pop("role")
    profile = db.get(Profile, user.id)
    if profile is None:
        profile = Profile(user_id=user.id, preferences={})
        db.add(profile)
    if "firstName" in patch or "lastName" in patch:
        user.full_name = f"{patch.get('firstName', current.firstName)} {patch.get('lastName', current.lastName)}".strip()
    profile.preferences = {**profile.preferences, **patch}
    db.add(AuditLog(organization_id=current.organizationId, user_id=user.id,
                    action="profile.update", details={"fields": fields}))
    db.commit()
    return user_to_response(db, user)


def bootstrap_org_workspace(db: Session, user: User) -> tuple[Organization, Workspace]:
    org = Organization(owner_id=user.id, name=user.company or f"Organisation de {user.full_name}")
    db.add(org)
    db.flush()
    ws = Workspace(organization_id=org.id, name="Transformation", workspace_type="transformation")
    db.add(ws)
    db.flush()
    return org, ws


def register_user(db: Session, payload: RegisterRequest) -> AuthResponse:
    email = payload.email.lower()
    if db.query(User.id).filter_by(email=email).first():
        raise HTTPException(409, "Cette adresse est déjà utilisée.")
    invite = None
    if payload.invitationToken:
        invite = (
            db.query(Invitation).filter_by(digest=token_digest(payload.invitationToken), email=email, closed_at=None)
            .filter(Invitation.expires_at > datetime.now(timezone.utc)).with_for_update().first()
        )
        if not invite:
            raise HTTPException(400, "Invitation invalide, expirée ou associée à une autre adresse.")
    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=f"{payload.firstName} {payload.lastName}",
        username=payload.username.strip() or email.split("@")[0][:64],
        company=payload.company.strip(),
        role=payload.role.strip(),
    )
    db.add(user)
    try:
        db.flush()
        db.add(Profile(user_id=user.id, preferences={"firstName": payload.firstName, "lastName": payload.lastName}))
        if invite:
            org = db.get(Organization, invite.organization_id)
            get_default_workspace(db, org)
            user.company = org.name
            db.add(Membership(user_id=user.id, organization_id=org.id, role=invite.role))
            invite.closed_at = datetime.now(timezone.utc)
            action = "team.invitation.accept"
        else:
            org, _ = bootstrap_org_workspace(db, user)
            action = "organization.create"
        db.add(AuditLog(organization_id=org.id, user_id=user.id, action=action,
                        details={"invitationId": invite.id} if invite else {}))
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.query(User.id).filter_by(email=email).first():
            raise HTTPException(409, "Cette adresse est déjà utilisée.") from None
        raise
    return _build_auth_response(db, user)


@lru_cache(maxsize=1)
def _missing_hash() -> str:
    return hash_password("no-account")


def login_user(db: Session, email: str, password: str, remember: bool = False) -> AuthResponse:
    user = db.query(User).filter_by(email=email.strip().lower()).first()
    valid = verify_password(password, user.password_hash if user else _missing_hash())
    if not user or not valid or not resolve_access(db, user):
        raise HTTPException(401, "Identifiants invalides ou compte désactivé.")
    return issue_session(db, user, remember)


def issue_session(db: Session, user: User, remember: bool, identity_id: str | None = None) -> AuthResponse:
    days = settings.refresh_token_expire_days
    deadline = datetime.now(timezone.utc) + timedelta(days=days if remember else min(7, days))
    return _build_auth_response(db, user, deadline, identity_id)


def refresh_session(db: Session, refresh_token: str) -> AuthResponse:
    payload = decode_token(refresh_token)
    user = user_for_token(db, payload, "refresh")
    if not user or not payload:
        raise HTTPException(401, "Session expirée.")
    return _build_auth_response(db, user, datetime.fromtimestamp(payload["exp"], timezone.utc), payload.get("oidc"))


def _session_scope(db: Session, user: User) -> tuple[AccessResponse, str]:
    access = resolve_access(db, user)
    if not access:
        raise HTTPException(403, "Accès désactivé.")
    org = access.organization
    ws = get_default_workspace(db, org)
    scope = AccessResponse(organizationId=org.id, organizationName=org.name, workspaceId=ws.id, accessRole=access.role)
    return scope, session_version(user.password_hash, access.revision)


def _build_auth_response(
    db: Session, user: User, deadline: datetime | None = None, identity_id: str | None = None,
) -> AuthResponse:
    scope, version = _session_scope(db, user)
    now = datetime.now(timezone.utc)
    deadline = deadline or now + timedelta(days=min(7, settings.refresh_token_expire_days))
    expires = min(deadline, now + timedelta(minutes=settings.access_token_expire_minutes))
    claims = {"org": scope.organizationId, "ws": scope.workspaceId, "version": version}
    if identity_id:
        claims["oidc"] = identity_id
    return AuthResponse(
        **scope.model_dump(),
        token=create_access_token(user.id, claims, expires_at=expires),
        refreshToken=create_refresh_token(user.id, claims, expires_at=deadline),
        user=user_to_response(db, user, scope),
        expiresAt=expires.isoformat(),
    )
