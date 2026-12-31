"""Background tasks — document parsing and embedding pipeline."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import SessionLocal
from app.models import Document, DocumentChunk
from app.services import embeddings, ingestion, storage
from app.workers.celery_app import celery_app


def process_document_sync(db: Session, document_id: str) -> None:
    doc = db.query(Document).filter_by(id=document_id).with_for_update().first()
    if not doc:
        return
    if doc.source_type != "upload":
        index_document_text(db, doc.id)
        return
    try:
        file_bytes = storage.read_document_upload(db, doc)
        if not file_bytes or len(file_bytes) > storage.LEGACY_UPLOAD_LIMIT:
            raise ValueError("Fichier absent ou hors limite.")
        text, meta = ingestion.extract_text(file_bytes, doc.file_name)
        if not text.strip() or "\x00" in text:
            raise ValueError("Aucun texte extrait.")
    except Exception:
        doc.status = "failed"
        doc.metadata_ = {**(doc.metadata_ or {}), "error": "parse_failed"}
        db.commit()
        return
    doc.extracted_text = text
    doc.metadata_ = {**{k: v for k, v in (doc.metadata_ or {}).items() if k != "error"}, **meta}
    index_document_text(db, doc.id)


@celery_app.task(name="app.workers.tasks.process_document")
def process_document(document_id: str) -> str:
    db = SessionLocal()
    try:
        process_document_sync(db, document_id)
        return document_id
    finally:
        db.close()


def enqueue_document_processing(document_id: str) -> None:
    if get_settings().celery_broker_url:
        try:
            process_document.delay(document_id)
            return
        except Exception:
            pass
    with SessionLocal() as db:
        process_document_sync(db, document_id)


def index_document_text(db: Session, document_id: str) -> None:
    doc = db.get(Document, document_id)
    if not doc or not doc.extracted_text:
        return
    db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).delete()
    chunks = ingestion.chunk_text(doc.extracted_text)
    texts = [c["text"] for c in chunks]
    try:
        vectors = embeddings.generate_embeddings(texts) if texts else []
        if vectors and (len(vectors) != len(texts) or not all(vectors)):
            raise ValueError("Incomplete embeddings")
    except Exception:
        # Keep keyword search available while the embedding provider is down.
        vectors = []
        doc.metadata_ = {**(doc.metadata_ or {}), "error": "embeddings_unavailable"}
    for i, chunk in enumerate(chunks):
        db.add(
            DocumentChunk(
                document_id=doc.id,
                chunk_text=chunk["text"],
                embedding=vectors[i] if i < len(vectors) else None,
                metadata_={"section": chunk.get("section", i)},
            )
        )
    doc.status = "indexed" if vectors else "parsed"
    db.commit()


@celery_app.task(name="app.workers.tasks.sync_connector")
def sync_connector(integration_id: str) -> dict:
    db = SessionLocal()
    try:
        from app.models import Integration, Workspace
        from app.services.connectors import get_connector

        row = db.get(Integration, integration_id)
        if not row:
            return {"error": "not_found"}
        if get_settings().production:
            return {"error": "demo_disabled"}
        ws = db.get(Workspace, row.workspace_id)
        if not ws:
            return {"error": "workspace_missing"}
        conn = get_connector(row.provider)
        return conn.sync(db, row, row.workspace_id, ws.organization.owner_id)
    finally:
        db.close()


def enqueue_connector_sync(provider: str, integration_id: str) -> dict:
    if get_settings().celery_broker_url:
        try:
            sync_connector.delay(integration_id)
            return {"provider": provider, "status": "syncing", "queued": True}
        except Exception:
            pass
    return sync_connector(integration_id)
