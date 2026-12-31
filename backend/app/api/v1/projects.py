from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import ValidationError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError

from app.core.deps import get_current_user, require_editor, require_owner
from app.database import get_db
from app.models import AuditLog, Project, User, Workspace
from app.schemas.projects import OrganizationSetup, ProjectCreate, ProjectResponse, ProjectUpdate
from app.services.workspace import get_user_org_workspace

router = APIRouter(prefix="/projects", tags=["projects"])


def _write_space(db, user, workspace_id):
    _, ws = get_user_org_workspace(db, user, workspace_id)
    # Serialize dependency changes within one workspace, including deletes.
    return db.query(Workspace).filter_by(id=ws.id).with_for_update().one()


def _conflict():
    return HTTPException(409, "Projet modifié par une autre personne. Actualisez le portefeuille.")


def _record(db, ws, user, action, details):
    db.add(AuditLog(organization_id=ws.organization_id, user_id=user.id,
                    action=action, details={**details, "workspaceId": ws.id}))
    try:
        db.commit()
    except StaleDataError:
        db.rollback()
        raise _conflict()


def _writable_project(project_id: str, workspace_id: str | None = None,
                      user: User = Depends(require_editor), db: Session = Depends(get_db)):
    ws = _write_space(db, user, workspace_id)
    item = db.query(Project).filter_by(id=project_id, workspace_id=ws.id).first()
    if not item:
        raise HTTPException(404, "Projet introuvable.")
    return ws, item


def _versioned_project(target: tuple[Workspace, Project] = Depends(_writable_project),
                       expected_version: int = Query(..., ge=1)):
    # Resolve permissions and workspace isolation before FastAPI validates the version.
    _, item = target
    if item.version != expected_version:
        raise _conflict()
    return target


def _check_graph(db, ws, dependencies, project_id=None):
    if not dependencies:
        return
    graph = dict(db.query(Project.id, Project.dependencies).filter_by(workspace_id=ws.id).all())
    if not set(dependencies).issubset(graph):
        raise HTTPException(422, "Dépendance absente de cet espace.")
    pending, visited = list(dependencies), set()
    while pending:
        node = pending.pop()
        if node == project_id:
            raise HTTPException(422, "Une dépendance circulaire est interdite.")
        if node not in visited:
            visited.add(node)
            pending.extend(graph.get(node) or [])


def _values(data):
    values = data.model_dump()
    variance = max(0, data.budget_spent / data.budget_planned - 1) if data.budget_planned else 0
    score = data.progress * .4 + data.impact_score * .3 + (100 - data.risk_score) * .3 - variance * 40
    values["health_score"] = int(min(100, max(0, score)) + .5)
    return values


def _to_response(p: Project) -> ProjectResponse:
    return ProjectResponse(
        id=p.id,
        version=p.version,
        workspace_id=p.workspace_id,
        name=p.title,
        description=p.description,
        owner=p.owner,
        status=p.status,
        phase=p.phase,
        progress=p.progress,
        budgetPlanned=p.budget_planned,
        budgetSpent=p.budget_spent,
        riskScore=p.risk_score,
        impactScore=p.impact_score,
        startDate=p.start_date,
        dueDate=p.due_date,
        dependencies=p.dependencies or [],
        tags=p.tags or [],
        changePlan=p.change_plan,
    )


@router.get("", response_model=list[ProjectResponse])
def list_projects(
    workspace_id: str | None = Query(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _, ws = get_user_org_workspace(db, user, workspace_id)
    projects = db.query(Project).filter(Project.workspace_id == ws.id).order_by(Project.created_at.desc()).all()
    return [_to_response(p) for p in projects]


@router.get("/activity")
def activity(limit: int = Query(50, ge=1, le=100), user: User = Depends(require_owner), db: Session = Depends(get_db)):
    org, _ = get_user_org_workspace(db, user)
    entries = db.query(AuditLog, User).join(User, User.id == AuditLog.user_id).filter(
        AuditLog.organization_id == org.id
    ).order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(limit).all()
    return [
        {"id": e.id, "actor": actor.full_name or actor.email, "action": e.action,
         "at": e.created_at, "project": (e.details or {}).get("title", "")}
        for e, actor in entries
    ]


@router.get("/organization")
def organization(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    org, _ = get_user_org_workspace(db, user)
    return {**(org.onboarding or {}), "name": org.name, "industry": org.industry, "size": org.size,
            "onboarded": bool(org.onboarding)}


@router.patch("/organization")
def configure(payload: OrganizationSetup, user: User = Depends(require_owner), db: Session = Depends(get_db)):
    org, ws = get_user_org_workspace(db, user)
    org.name, org.industry, org.size = payload.name, payload.industry, payload.size
    org.onboarding = payload.model_dump(exclude={"name", "industry", "size"})
    _record(db, ws, user, "organization.updated", {})
    return {**payload.model_dump(), "onboarded": True}


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreate, workspace_id: str | None = None,
                   user: User = Depends(require_editor), db: Session = Depends(get_db)):
    ws = _write_space(db, user, workspace_id)
    _check_graph(db, ws, payload.dependencies)
    values = _values(payload)
    values["owner"] = payload.owner or user.full_name[:128]
    item = Project(workspace_id=ws.id, **values)
    db.add(item)
    db.flush()
    _record(db, ws, user, "project.created", {"id": item.id, "title": item.title})
    return _to_response(item)


@router.patch("/{project_id}", response_model=ProjectResponse)
def update_project(payload: ProjectUpdate, target: tuple[Workspace, Project] = Depends(_versioned_project),
                   user: User = Depends(require_editor), db: Session = Depends(get_db)):
    ws, item = target
    patch = payload.model_dump(exclude_unset=True)
    if not patch:
        raise HTTPException(422, "Aucune modification.")
    old = {key: getattr(item, key) for key in ProjectCreate.model_fields}
    try:
        data = ProjectCreate.model_validate({**old, **patch})
    except ValidationError:
        raise HTTPException(422, "Vérifiez les dates, les scores et les montants du projet.")
    _check_graph(db, ws, data.dependencies, item.id)
    # Form submissions can repeat every field. Keep the audit trail and the
    # version tied to actual edits, including an explicit removal of the owner.
    values = _values(data)
    changed = sorted(key for key in patch if values[key] != old[key])
    if not changed:
        return _to_response(item)
    for key in changed:
        setattr(item, key, values[key])
    item.health_score = values["health_score"]
    _record(db, ws, user, "project.updated", {"id": item.id, "title": item.title, "fields": changed})
    return _to_response(item)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(target: tuple[Workspace, Project] = Depends(_versioned_project),
                   user: User = Depends(require_editor), db: Session = Depends(get_db)):
    ws, item = target
    project_id = item.id
    related = []
    for other in db.query(Project).filter_by(workspace_id=ws.id):
        if project_id in (other.dependencies or []):
            other.dependencies = [dep for dep in other.dependencies if dep != project_id]
            related.append(other.id)
    db.delete(item)
    _record(db, ws, user, "project.deleted", {"id": item.id, "title": item.title, "unlinked": related})
