"""4CHGM Enterprise AI Backend — FastAPI application."""

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from app.api.legacy import router as legacy_router
from app.api.v1.router import api_router
from app.config import get_settings

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Enterprise transformation intelligence API — auth, documents, RAG, copilot",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
if not settings.production:
    app.include_router(legacy_router)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    # FastAPI normally echoes invalid input, including credentials and tokens.
    errors = [
        {"loc": error["loc"], "type": error["type"], "msg": error["msg"]}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": errors})


@app.get("/")
def root():
    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "status": "ok",
        "docs": "/docs",
        "health": "/health",
        "api": "/api/v1",
        "hint": "Frontend on Vercel · PostgreSQL + Redis + R2 on Railway/Cloudflare",
    }


@app.get("/health")
def health():
    """Liveness probe — must stay fast (Railway healthcheck)."""
    return {
        "status": "ok",
        "openai": settings.openai_enabled,
        "r2": settings.r2_enabled,
        "database_configured": bool(settings.database_url),
        "environment": settings.environment,
    }


@app.get("/health/ready")
def health_ready():
    """Readiness probe — verifies database connectivity when configured."""
    if not settings.database_url:
        raise HTTPException(503, detail={"status": "degraded", "database": "not_configured"})
    try:
        from sqlalchemy import text

        from app.database import engine

        with engine.connect() as conn:
            revision = conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
            if revision != "007_change_plan":
                raise RuntimeError("Schéma incomplet.")
            # This query verifies fields added across all revisions without reading customer rows.
            conn.execute(text(
                "SELECT m.revision, p.version, p.change_plan, o.onboarding, i.provider, f.browser_digest, u.content "
                "FROM memberships m, projects p, organizations o, oidc_identities i, "
                "oidc_flows f, document_uploads u WHERE false"
            ))
        return {"status": "ok", "database": "connected", "revision": revision}
    except Exception:
        raise HTTPException(503, detail={"status": "degraded", "database": "unavailable"}) from None
