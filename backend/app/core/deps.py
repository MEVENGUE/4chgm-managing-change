"""Bearer authentication with server-side organisation access checks."""

from hmac import compare_digest

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.security import decode_token, session_version
from app.database import get_db
from app.models import OIDCIdentity, User
from app.services.workspace import resolve_access

bearer_scheme = HTTPBearer(auto_error=False)


def user_for_token(db: Session, payload: dict | None, kind: str) -> User | None:
    if not payload or payload.get("type") != kind or not payload.get("sub"):
        return None
    user = db.get(User, payload["sub"])
    access = resolve_access(db, user) if user else None
    if not access or payload.get("org") != access.organization.id:
        return None
    if "oidc" in payload:
        identity = db.get(OIDCIdentity, payload["oidc"])
        if not identity or identity.user_id != user.id:
            return None
    expected = session_version(user.password_hash, access.revision)
    value = payload.get("version")
    return user if isinstance(value, str) and compare_digest(value.encode(), expected.encode()) else None


def get_optional_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    if not creds or not creds.credentials:
        return None
    return user_for_token(db, decode_token(creds.credentials), "access")


def get_current_user(user: User | None = Depends(get_optional_user)) -> User:
    if not user:
        raise HTTPException(401, "Session non valide ou expirée.", headers={"WWW-Authenticate": "Bearer"})
    return user


def require_editor(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
    access = resolve_access(db, user)
    if not access or access.role not in {"owner", "editor"}:
        raise HTTPException(403, "Cet espace est en lecture seule pour votre compte.")
    return user


def require_owner(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
    access = resolve_access(db, user)
    if not access or access.role != "owner":
        raise HTTPException(403, "Action réservée au propriétaire de l’organisation.")
    return user
