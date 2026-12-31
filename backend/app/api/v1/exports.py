from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, StrictBool
from sqlalchemy.orm import Session

from app.agents.base import AgentContext, AgentType, run_agent
from app.core.deps import get_current_user, require_editor
from app.database import get_db
from app.models import Project, User
from app.services.export_engine import export_and_store, generate_ppt_summary
from app.services.report_metrics import analyze
from app.services.report_comment import optional_comment
from app.services.portfolio_pdf import render_report
from app.services.knowledge_engine import build_context_block, hybrid_retrieve
from app.services.workspace import get_user_org_workspace

router = APIRouter(prefix="/exports", tags=["exports"])
ReportLanguage = Literal["fr", "en", "de", "zh", "ja", "ru"]


class ExportRequest(BaseModel):
    consentAccepted: StrictBool = False
    title: str = "4CHGM Executive Report"
    orgName: str = "Enterprise"
    format: str = "pdf"  # pdf | pptx
    locale: ReportLanguage = "en"


class AnalysisRequest(BaseModel):
    locale: ReportLanguage
    consentAccepted: StrictBool


def _report(db, org, ws, locale, with_ai=False):
    as_of = datetime.now(timezone.utc)
    projects = db.query(Project).filter(Project.workspace_id == ws.id).order_by(Project.title, Project.id).all()
    snapshot = analyze(projects, as_of.date())
    comment = optional_comment(snapshot, locale) if with_ai else None
    return render_report(snapshot, org.name, locale, as_of, comment)


def _download(content):
    return Response(content=content, media_type="application/pdf", headers={
        "Content-Disposition": "attachment; filename=4chgm-executive-report.pdf",
        "Cache-Control": "private, no-store",
    })


class AgentRequest(BaseModel):
    consentAccepted: StrictBool = False
    agent: str
    query: str


@router.post("/executive")
def export_executive(req: ExportRequest, user: User = Depends(require_editor), db: Session = Depends(get_db)):
    if not req.consentAccepted:
        raise HTTPException(403, "Le traitement des données n’a pas été accepté.")
    org, ws = get_user_org_workspace(db, user)
    if req.format == "pptx":
        projects = db.query(Project.title, Project.progress, Project.status).filter(Project.workspace_id == ws.id).limit(6).all()
        bullets = [f"{p.title}: {p.status}, progress {p.progress}%" for p in projects]
        data = generate_ppt_summary(req.title, bullets)
        key, url = export_and_store(data, f"{req.title}.pptx", "exports", org.id, ws.id, user.id, "application/vnd.openxmlformats-officedocument.presentationml.presentation")
        return {"format": "pptx", "storageKey": key, "url": url, "size": len(data)}

    data = _report(db, org, ws, req.locale)
    key, url = export_and_store(data, f"{req.title}.pdf", "exports", org.id, ws.id, user.id, "application/pdf")
    return {"format": "pdf", "storageKey": key, "url": url, "size": len(data)}


@router.get("/executive/download")
def download_executive_pdf(
    locale: ReportLanguage = "en",
    user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    org, ws = get_user_org_workspace(db, user)
    return _download(_report(db, org, ws, locale))


@router.post("/executive/analysis")
def download_with_comment(req: AnalysisRequest, user: User = Depends(require_editor), db: Session = Depends(get_db)):
    if not req.consentAccepted:
        raise HTTPException(403, "Le traitement des données n’a pas été accepté.")
    org, ws = get_user_org_workspace(db, user)
    return _download(_report(db, org, ws, req.locale, with_ai=True))


@router.post("/agents/run")
def run_specialized_agent(req: AgentRequest, user: User = Depends(require_editor), db: Session = Depends(get_db)):
    if not req.consentAccepted:
        raise HTTPException(403, "Le traitement des données n’a pas été accepté.")
    _, ws = get_user_org_workspace(db, user)
    try:
        agent_type = AgentType(req.agent)
    except ValueError:
        agent_type = AgentType.EXECUTIVE
    hits = hybrid_retrieve(db, ws.id, req.query, top_k=6)
    ctx = AgentContext(agent=agent_type, workspace_id=ws.id, query=req.query, retrieved_context=build_context_block(hits))
    result = run_agent(ctx)
    return {
        "agent": result.agent.value,
        "content": result.content,
        "citations": [{"title": h.title, "snippet": h.snippet} for h in hits[:4]],
        "suggested_actions": result.suggested_actions,
    }
