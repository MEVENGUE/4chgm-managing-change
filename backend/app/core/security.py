"""Short-lived access tokens and absolute refresh deadlines."""

from datetime import datetime, timedelta, timezone
from hashlib import sha256
import hmac
from typing import Any
from uuid import uuid4

import bcrypt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from jose import JWTError, jwt

from app.config import get_settings

settings = get_settings()
passwords = PasswordHasher()


def hash_password(password: str) -> str:
    return passwords.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    try:
        if hashed.startswith(("$2b$", "$2a$", "$2y$")):
            # Older 4CHGM accounts used bcrypt through passlib.
            return bcrypt.checkpw(plain.encode("utf-8")[:72], hashed.encode("ascii"))
        return passwords.verify(hashed, plain)
    except (InvalidHashError, VerificationError, ValueError):
        return False


def token_digest(token: str) -> str:
    return sha256(token.encode()).hexdigest()


def session_version(password_hash: str, revision: str) -> str:
    """A password reset or membership revocation invalidates both token types."""
    return hmac.new(settings.jwt_secret.encode(), f"{revision}|{password_hash}".encode(), sha256).hexdigest()


def _token(subject: str, kind: str, expire: datetime, extra: dict[str, Any]) -> str:
    payload = {**extra, "jti": str(uuid4()), "sub": subject, "exp": expire, "type": kind}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def create_access_token(subject: str, extra: dict[str, Any] | None = None, *, expires_at: datetime | None = None) -> str:
    expire = expires_at or datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    return _token(subject, "access", expire, extra or {})


def create_refresh_token(subject: str, extra: dict[str, Any], *, expires_at: datetime) -> str:
    return _token(subject, "refresh", expires_at, extra)


def decode_token(token: str) -> dict[str, Any] | None:
    try:
        return jwt.decode(
            token, settings.jwt_secret, algorithms=[settings.jwt_algorithm],
            options={"require_exp": True, "require_sub": True},
        )
    except (JWTError, ValueError, TypeError):
        return None
