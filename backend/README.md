# 4CHGM Enterprise AI Backend

FastAPI backend for **4CHGM — Managing Change**: PostgreSQL, JWT auth, document ingestion, semantic search (JSON embeddings), OpenAI copilot, Cloudflare R2.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for full system design.

## Quick Start

```bash
cd backend
cp .env.example .env
docker compose up -d    # PostgreSQL + Redis + API
```

Or without Docker:

```bash
pip install -r requirements.txt
python -m scripts.ensure_migrations
uvicorn main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

## Railway

1. Root Directory: `backend`
2. Add **PostgreSQL** + **Redis** plugins (standard Railway Postgres works — no pgvector extension required)
3. Set `ENVIRONMENT=production`, `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS` and `FRONTEND_URL`. See [the operating guide](../docs/exploitation.md) for optional services.
4. `start.sh` verifies the schema and upgrades it **before** starting Uvicorn. Check `/health/ready`. If an upgrade fails, keep the backup, inspect the schema and the Alembic revision, then retry after reconciliation. Never reset a shared database to work around an upgrade failure.

## Frontend Connection

In Vercel, set:

```
NEXT_PUBLIC_API_URL=https://your-api.up.railway.app
```

Rebuild Next.js. The browser uses `/api/gateway/*` with HttpOnly cookies. The gateway calls `/api/v1/*`. PostgreSQL stores projects, document metadata and extracted text. New uploads use the database by default, or private R2 storage when enabled. Preserve existing file volumes for legacy files.
