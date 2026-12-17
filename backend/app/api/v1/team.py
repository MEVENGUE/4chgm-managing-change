"""Private invitations for new accounts and reversible membership revocation."""

from datetime import datetime, timedelta, timezone
import secrets
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, EmailStr
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_owner
from app.core.security import token_digest
from app.database import get_db
from app.models import AuditLog, Invitation, Membership, Organization, User
from app.services.workspace import get_user_org_workspace

router = APIRouter(prefix="/team", tags=["team"])


class Grant(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["viewer", "editor"]


class InvitationRequest(Grant):
    email: EmailStr


class MemberUpdate(Grant):
    active: Literal[True] | None = None


def _iso(dt: datetime) -> str:
    return (dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)).isoformat()


def _member(user: User, role: str, active: bool) -> dict:
    return {"id": user.id, "email": user.email, "name": user.full_name, "role": role, "active": active}


def _audit(db: Session, user: User, org: Organization, action: str, **details) -> None:
    db.add(AuditLog(organization_id=org.id, user_id=user.id, action=action, details=details))


@router.get("")
def get_team(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    org, _ = get_user_org_workspace(db, user)
    owner = org.owner_id == user.id
    members = [_member(org.owner, "owner", True)]
    query = db.query(User, Membership).join(Membership, Membership.user_id == User.id).filter(
        Membership.organization_id == org.id,
    )
    if not owner:
        query = query.filter(Membership.active.is_(True))
    for member, access in query.order_by(User.full_name, User.id):
        members.append(_member(member, access.role, access.active))
    invitations = []
    if owner:
        rows = db.query(Invitation).filter_by(organization_id=org.id, closed_at=None).filter(
            Invitation.expires_at > datetime.now(timezone.utc)
        ).order_by(Invitation.expires_at.desc())
        invitations = [
            {"id": row.id, "email": row.email, "role": row.role, "expiresAt": _iso(row.expires_at)}
            for row in rows
        ]
    return {
        "organizationId": org.id, "name": org.name,
        "role": "owner" if owner else db.get(Membership, user.id).role,
        "members": members, "invitations": invitations,
    }


@router.post("/invitations", status_code=201)
def invite(payload: InvitationRequest, response: Response, user: User = Depends(require_owner), db: Session = Depends(get_db)):
    org, _ = get_user_org_workspace(db, user)
    # Serialize invitations to the same organisation, without locking accounts
    # or pending invitations of another tenant.
    db.query(Organization).filter_by(id=org.id).with_for_update().one()
    email = payload.email.lower()
    if db.query(User.id).filter_by(email=email).first():
        raise HTTPException(409, "Cette adresse est déjà utilisée. Réactivez le membre si nécessaire.")
    now = datetime.now(timezone.utc)
    existing = db.query(Invitation).filter_by(organization_id=org.id, email=email, closed_at=None)
    if existing.filter(Invitation.expires_at > now).first():
        raise HTTPException(409, "Une invitation est déjà active. Révoquez-la avant de créer un nouveau lien.")
    token = secrets.token_urlsafe(32)
    expires = now + timedelta(hours=48)
    invite = Invitation(organization_id=org.id, email=email, role=payload.role, digest=token_digest(token), expires_at=expires)
    db.add(invite)
    db.flush()
    _audit(db, user, org, "team.invitation.create", invitationId=invite.id, role=invite.role)
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return {"token": token, "expiresAt": _iso(expires)}


@router.delete("/invitations/{invitation_id}", status_code=204)
def cancel(invitation_id: str, user: User = Depends(require_owner), db: Session = Depends(get_db)):
    org, _ = get_user_org_workspace(db, user)
    row = db.query(Invitation).filter_by(
        organization_id=org.id, id=invitation_id, closed_at=None
    ).with_for_update().first()
    if not row:
        raise HTTPException(404, "Invitation introuvable.")
    row.closed_at = datetime.now(timezone.utc)
    _audit(db, user, org, "team.invitation.revoke", invitationId=invitation_id)
    db.commit()


def _membership(db: Session, org: Organization, member_id: str) -> Membership:
    row = db.query(Membership).filter_by(organization_id=org.id, user_id=member_id).with_for_update().first()
    if not row:
        raise HTTPException(404, "Membre introuvable.")
    return row


@router.patch("/members/{member_id}")
def edit(member_id: str, payload: MemberUpdate, user: User = Depends(require_owner), db: Session = Depends(get_db)):
    org, _ = get_user_org_workspace(db, user)
    row = _membership(db, org, member_id)
    if not row.active and payload.active is not True:
        raise HTTPException(409, "La réactivation du membre doit être confirmée.")
    previous = row.role if row.active else "inactive"
    row.active = True
    row.role = payload.role
    _audit(db, user, org, "team.member.update", memberId=member_id, previous=previous, role=row.role)
    db.commit()
    return {"ok": True}


@router.delete("/members/{member_id}", status_code=204)
def revoke(member_id: str, user: User = Depends(require_owner), db: Session = Depends(get_db)):
    org, _ = get_user_org_workspace(db, user)
    row = _membership(db, org, member_id)
    if row.active:
        row.active = False
        row.revision = str(uuid4())
        _audit(db, user, org, "team.member.revoke", memberId=member_id)
        db.commit()
