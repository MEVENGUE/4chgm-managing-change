"""Resolve tenant and access rights from the database, never from a job title."""

from dataclasses import dataclass

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models import Membership, Organization, User, Workspace


@dataclass(frozen=True)
class Access:
    organization: Organization
    role: str
    revision: str


def resolve_access(db: Session, user: User) -> Access | None:
    org = db.query(Organization).filter_by(owner_id=user.id).order_by(Organization.created_at, Organization.id).first()
    if org:
        return Access(org, "owner", org.id)
    membership = db.get(Membership, user.id)
    if not membership or not membership.active or membership.role not in {"editor", "viewer"}:
        return None
    org = db.get(Organization, membership.organization_id)
    return Access(org, membership.role, membership.revision) if org else None


def get_default_workspace(db: Session, org: Organization, workspace_id: str | None = None) -> Workspace:
    query = db.query(Workspace).filter_by(organization_id=org.id)
    if workspace_id is not None:
        query = query.filter_by(id=workspace_id)
    ws = query.order_by(Workspace.id).first()
    if not ws:
        raise HTTPException(status_code=404, detail="Espace de travail introuvable.")
    return ws


def get_user_org_workspace(db: Session, user: User, workspace_id: str | None = None) -> tuple[Organization, Workspace]:
    access = resolve_access(db, user)
    if not access:
        raise HTTPException(status_code=403, detail="Accès à cette organisation refusé.")
    return access.organization, get_default_workspace(db, access.organization, workspace_id)
