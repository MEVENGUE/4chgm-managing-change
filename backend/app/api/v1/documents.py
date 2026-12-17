from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session, load_only

from app.core.deps import get_current_user, require_editor
from app.database import get_db
from app.models import AuditLog, Document, DocumentChunk, DocumentUpload, User
from app.models.uploads import MAX_UPLOAD_BYTES
from app.schemas.documents import DocumentResponse, DocumentSearchResult
from app.services import ingestion, storage
from app.services.knowledge_engine import hybrid_retrieve
from app.services.workspace import get_user_org_workspace
from app.workers.tasks import enqueue_document_processing

router = APIRouter(prefix="/documents", tags=["documents"])


def _safe_metadata(doc: Document) -> dict:
    metadata = dict(doc.metadata_ or {})
    if metadata.get("error") and metadata["error"] not in ("embeddings_unavailable", "file_not_found", "parse_failed"):
        metadata["error"] = "parse_failed"
    return metadata


def _to_response(doc: Document) -> DocumentResponse:
    return DocumentResponse(
        id=doc.id,
        workspace_id=doc.workspace_id,
        file_name=doc.file_name,
        file_type=doc.file_type,
        source_type=doc.source_type,
        storage_url="",
        status=doc.status,
        extracted_text=(doc.extracted_text or '')[:2000],
        metadata=_safe_metadata(doc),
        created_at=doc.created_at.isoformat() if doc.created_at else "",
    )


@router.get("/search/semantic", response_model=list[DocumentSearchResult])
def search_documents(
    q: str = Query(..., min_length=2),
    consentAccepted: str = Query(""),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _, ws = get_user_org_workspace(db, user)
    if consentAccepted != "true":
        raise HTTPException(403, "Le traitement des données n’a pas été accepté.")
    hits = hybrid_retrieve(db, ws.id, q, top_k=8)
    return [
        DocumentSearchResult(
            document_id=h.source_id,
            file_name=h.title,
            snippet=h.snippet,
            score=h.score,
        )
        for h in hits
    ]


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    consentAccepted: str = Form(""),
    user: User = Depends(require_editor),
    db: Session = Depends(get_db),
):
    if consentAccepted != "true":
        raise HTTPException(403, "Le traitement des données n’a pas été accepté.")
    org, ws = get_user_org_workspace(db, user)
    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(422, "Le fichier est vide.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Fichier trop volumineux (4 Mo maximum).")

    file_name = (file.filename or "").replace("\\", "/").split("/")[-1]
    file_type = ingestion.detect_file_type(file_name)
    if file_type == "unknown" or len(file_name) > 512:
        raise HTTPException(415, "Format ou nom de fichier non pris en charge.")
    doc = Document(
        workspace_id=ws.id,
        user_id=user.id,
        file_name=file_name,
        file_type=file_type,
        source_type="upload",
        status="processing",
        metadata_={"size_bytes": len(content)},
    )
    try:
        db.add(doc)
        db.flush()
        document_id = doc.id
        db.add(AuditLog(organization_id=org.id, user_id=user.id, action="document.upload",
                        details={"document_id": document_id, "file_name": file_name}))
        storage.store_document_upload(db, doc, org.id, content, file.content_type or "application/octet-stream")
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(503, "Enregistrement du fichier impossible. Réessayez plus tard.") from None
    enqueue_document_processing(document_id)
    db.refresh(doc)
    return _to_response(doc)


class DocumentSummary(BaseModel):
    id: str
    file_name: str
    source_type: str
    created_at: str
    status: str
    metadata: dict[str, str]


@router.get("", response_model=list[DocumentResponse | DocumentSummary])
def list_documents(
    summary: bool = False,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _, ws = get_user_org_workspace(db, user)
    query = db.query(Document).filter(Document.workspace_id == ws.id).order_by(Document.created_at.desc())
    if not summary:
        return [_to_response(d) for d in query]
    documents = query.options(load_only(
        Document.id, Document.file_name, Document.source_type, Document.created_at,
        Document.status, Document.metadata_,
    ))
    results = []
    for doc in documents:
        error = _safe_metadata(doc).get("error")
        results.append(DocumentSummary(
            id=doc.id, file_name=doc.file_name, source_type=doc.source_type,
            created_at=doc.created_at.isoformat() if doc.created_at else "",
            status=doc.status, metadata={"error": error} if error else {},
        ))
    return results


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _, ws = get_user_org_workspace(db, user)
    doc = db.query(Document).filter(Document.id == document_id, Document.workspace_id == ws.id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    return _to_response(doc)


@router.post("/{document_id}/parse", response_model=DocumentResponse)
def parse_document(document_id: str, user: User = Depends(require_editor), db: Session = Depends(get_db),
                   consentAccepted: str = Form("")):
    if consentAccepted != "true":
        raise HTTPException(403, "Le traitement des données n’a pas été accepté.")
    _, ws = get_user_org_workspace(db, user)
    doc = db.query(Document).filter(Document.id == document_id, Document.workspace_id == ws.id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    from app.workers.tasks import process_document_sync

    process_document_sync(db, doc.id)
    db.refresh(doc)
    return _to_response(doc)


@router.delete("/{document_id}", status_code=204)
def delete_document(document_id: str, user: User = Depends(require_editor), db: Session = Depends(get_db)):
    org, ws = get_user_org_workspace(db, user)
    doc = db.query(Document).filter_by(id=document_id, workspace_id=ws.id).with_for_update().first()
    if not doc:
        raise HTTPException(404, "Document introuvable.")
    try:
        db.query(DocumentChunk).filter_by(document_id=doc.id).delete()
        in_database = doc.storage_url == storage.DATABASE_UPLOAD
        if in_database:
            # Also remove the original on SQLite connections without FK enforcement.
            db.query(DocumentUpload).filter_by(document_id=doc.id).delete()
        db.add(AuditLog(organization_id=org.id, user_id=user.id, action="document.delete",
                        details={"document_id": doc.id}))
        db.delete(doc)
        db.flush()
        if not in_database:
            storage.delete_upload(doc.storage_key, doc.storage_url, org.id, ws.id, doc.user_id)
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(503, "Suppression du fichier impossible. Réessayez plus tard.") from None
