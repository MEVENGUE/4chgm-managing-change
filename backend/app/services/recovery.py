"""Private, short-lived, single-use password recovery via SMTP."""

from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
import logging
import secrets
import smtplib
import ssl

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.security import hash_password, token_digest, verify_password
from app.database import SessionLocal
from app.models import AuditLog, PasswordReset, User
from app.services.workspace import resolve_access

logger = logging.getLogger(__name__)


def _send(email: str, token: str) -> None:
    settings = get_settings()
    message = EmailMessage()
    message["From"] = settings.smtp_from
    message["To"] = email
    message["Subject"] = "Réinitialiser votre mot de passe 4CHGM"
    link = f"{settings.frontend_url.rstrip('/')}/reset-password#token={token}"
    message.set_content(
        f"Pour définir un nouveau mot de passe, ouvrez ce lien dans les 30 minutes.\n\n{link}\n\n"
        "Si vous n’avez pas demandé ce changement, ignorez ce message."
    )
    context = ssl.create_default_context()
    if settings.smtp_port == 465:
        connection = smtplib.SMTP_SSL(settings.smtp_host, 465, timeout=10, context=context)
    else:
        connection = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10)
    with connection as smtp:
        if settings.smtp_port != 465:
            smtp.starttls(context=context)
        if settings.smtp_username:
            smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)


def request_recovery(email: str) -> None:
    # Called after returning the same public response for all addresses.
    with SessionLocal() as db:
        user = db.query(User).filter_by(email=email.lower()).with_for_update().first()
        if not user or not resolve_access(db, user):
            return
        now = datetime.now(timezone.utc)
        record = db.get(PasswordReset, user.id)
        if record and record.issued_at.replace(tzinfo=timezone.utc) > now - timedelta(minutes=2):
            return
        token = secrets.token_urlsafe(32)
        digest = token_digest(token)
        if not record:
            record = PasswordReset(user_id=user.id)
            db.add(record)
        record.issued_at = now
        record.expires_at = now + timedelta(minutes=30)
        record.digest = digest
        db.commit()
        try:
            _send(email, token)
        except (OSError, ValueError, smtplib.SMTPException):
            logger.error("Échec de l’envoi du courriel de récupération 4CHGM.")
            db.query(PasswordReset).filter_by(digest=digest).delete()
            db.commit()


def _replace_password(db: Session, user: User, password: str, action: str) -> None:
    access = resolve_access(db, user)
    if not access:
        raise HTTPException(403, "Accès désactivé.")
    user.password_hash = hash_password(password)
    db.query(PasswordReset).filter_by(user_id=user.id).delete()
    db.add(AuditLog(organization_id=access.organization.id, user_id=user.id, action=action))
    db.commit()


def reset_password(db: Session, token: str, password: str) -> None:
    digest = token_digest(token)
    # Requests and password changes always lock the same user first.
    user_id = db.query(PasswordReset.user_id).filter_by(digest=digest).scalar()
    user = db.query(User).filter_by(id=user_id).with_for_update().first() if user_id else None
    if not user or not (
        db.query(PasswordReset).filter_by(digest=digest, user_id=user.id)
        .filter(PasswordReset.expires_at > datetime.now(timezone.utc)).first()
    ):
        raise HTTPException(400, "Lien de récupération invalide ou expiré.")
    _replace_password(db, user, password, "password.reset")


def change_password(db: Session, user: User, current: str, password: str) -> None:
    user = db.query(User).filter_by(id=user.id).with_for_update().populate_existing().one()
    if not verify_password(current, user.password_hash):
        raise HTTPException(400, "Mot de passe actuel incorrect.")
    if current == password:
        raise HTTPException(400, "Choisissez un nouveau mot de passe différent de l’ancien.")
    _replace_password(db, user, password, "password.change")
