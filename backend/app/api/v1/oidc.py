"""Login with previously linked identities. Email never selects a local account."""

from datetime import datetime, timedelta, timezone
from secrets import compare_digest, token_urlsafe
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, ConfigDict, Field, StrictBool
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.deps import bearer_scheme, get_current_user, user_for_token
from app.core.security import decode_token, token_digest, verify_password
from app.database import get_db
from app.models import AuditLog, OIDCFlow, OIDCIdentity, User
from app.services import oidc
from app.services.auth_service import issue_session
from app.services.workspace import resolve_access


def no_store(response: Response):
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(prefix="/auth/oauth", tags=["auth"], dependencies=[Depends(no_store)])
PROVIDERS = ("google", "microsoft")


class StartRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Literal["link", "login"]
    remember: StrictBool = False
    currentPassword: str | None = Field(default=None, max_length=1024, repr=False)


class CompleteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str = Field(min_length=1, max_length=8192, repr=False)
    state: str = Field(pattern=r"^[a-zA-Z0-9_-]{43}$", repr=False)
    browserToken: str = Field(pattern=r"^[a-zA-Z0-9_-]{43}$", repr=False)


class UnlinkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    currentPassword: str = Field(min_length=1, max_length=1024, repr=False)


def _client(provider: oidc.Provider) -> oidc.Client:
    client = oidc.configured(provider)
    if not client:
        raise HTTPException(503, "Ce fournisseur de connexion n’est pas configuré.")
    return client


def _session_user(db: Session, creds: HTTPAuthorizationCredentials | None) -> User:
    user = user_for_token(db, decode_token(creds.credentials), "access") if creds else None
    if not user:
        raise HTTPException(401, "Reconnectez-vous pour associer un compte.")
    return user


def _confirm(user: User, password: str | None):
    if not password or not verify_password(password, user.password_hash):
        raise HTTPException(403, "Le mot de passe actuel est requis ou incorrect.")


def _audit(db: Session, user: User, action: str, provider: str):
    access = resolve_access(db, user)
    if not access:
        raise HTTPException(403, "Accès désactivé.")
    db.add(AuditLog(organization_id=access.organization.id, user_id=user.id,
                    action=f"oauth.{action}", details={"provider": provider}))


@router.get("/providers")
def providers():
    return {name: bool(oidc.configured(name)) for name in PROVIDERS}


@router.get("/links")
def links(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    names = {identity.provider for identity in db.query(OIDCIdentity).filter_by(user_id=user.id)}
    return {name: name in names for name in PROVIDERS}


@router.post("/{provider}/start")
def start(
    provider: oidc.Provider, payload: StartRequest, db: Session = Depends(get_db),
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
):
    client = _client(provider)
    user_id = session_digest = None
    if payload.mode == "link":
        user = _session_user(db, creds)
        _confirm(user, payload.currentPassword)
        user_id, session_digest = user.id, token_digest(creds.credentials)
        if db.query(OIDCIdentity).filter_by(user_id=user_id, provider=provider).first():
            raise HTTPException(409, "Un compte est déjà associé à ce fournisseur.")

    state, browser_token = token_urlsafe(32), token_urlsafe(32)
    now = datetime.now(timezone.utc)
    db.execute(delete(OIDCFlow).where(OIDCFlow.expires_at <= now))
    db.add(OIDCFlow(
        state_digest=token_digest(state), browser_digest=token_digest(browser_token),
        provider=provider, user_id=user_id, session_digest=session_digest,
        expires_at=now + timedelta(seconds=oidc.FLOW_SECONDS), remember=payload.remember,
    ))
    db.commit()
    return {
        "authorizationUrl": oidc.authorization_url(client, state),
        "browserToken": browser_token, "expiresIn": oidc.FLOW_SECONDS,
    }


@router.post("/{provider}/complete")
def complete(
    provider: oidc.Provider, payload: CompleteRequest, db: Session = Depends(get_db),
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
):
    client = _client(provider)
    # Claim once across all replicas, before the external call. A failed
    # exchange cannot be replayed and does not hold a database connection.
    request = db.execute(
        delete(OIDCFlow).where(
            OIDCFlow.state_digest == token_digest(payload.state),
            OIDCFlow.browser_digest == token_digest(payload.browserToken),
            OIDCFlow.provider == provider,
            OIDCFlow.expires_at > datetime.now(timezone.utc),
        ).returning(OIDCFlow.user_id, OIDCFlow.session_digest, OIDCFlow.remember)
    ).one_or_none()
    db.commit()
    if not request:
        raise HTTPException(400, "Autorisation invalide, déjà utilisée ou expirée.")
    if request.user_id and (
        not creds or not compare_digest(request.session_digest, token_digest(creds.credentials))
    ):
        raise HTTPException(403, "Utilisez la session qui a initié cette association.")

    subject = oidc.exchange(client, payload.code, payload.state)
    if request.user_id:
        user = _session_user(db, creds)
        if user.id != request.user_id:
            raise HTTPException(403, "Compte non autorisé.")
        db.add(OIDCIdentity(user_id=user.id, provider=provider, issuer=client.issuer, subject=subject))
        _audit(db, user, "link", provider)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(409, "Cette association existe déjà.") from None
        return {"linked": True, "provider": provider}

    identity = db.query(OIDCIdentity).filter_by(provider=provider, issuer=client.issuer, subject=subject).first()
    if not identity:
        raise HTTPException(403, "Connectez-vous avec votre mot de passe et associez ce compte dans les paramètres.")
    user = db.get(User, identity.user_id)
    _audit(db, user, "login", provider)
    result = issue_session(db, user, request.remember, identity.id)
    db.commit()
    return result


@router.delete("/{provider}/link", status_code=204)
def unlink(
    provider: oidc.Provider, payload: UnlinkRequest,
    user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    _confirm(user, payload.currentPassword)
    identity = db.query(OIDCIdentity).filter_by(user_id=user.id, provider=provider).with_for_update().first()
    if not identity:
        raise HTTPException(404, "Aucun compte associé.")
    db.delete(identity)
    db.execute(delete(OIDCFlow).where(OIDCFlow.user_id == user.id, OIDCFlow.provider == provider))
    _audit(db, user, "unlink", provider)
    db.commit()
