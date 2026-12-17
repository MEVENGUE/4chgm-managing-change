"""Private imports use R2 or the document database. Legacy files remain readable."""

from __future__ import annotations

import re
import uuid
from pathlib import Path

import boto3
from botocore.client import Config
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Document, DocumentUpload

settings = get_settings()
LOCAL_STORAGE = Path(__file__).resolve().parents[2] / "storage"
DATABASE_UPLOAD = "db://document_uploads"
LEGACY_UPLOAD_LIMIT = 10 * 1024 * 1024


def store_document_upload(db: Session, doc: Document, organization_id: str, content: bytes, content_type: str) -> None:
    """The caller commits the original, metadata and audit entry together."""
    if not settings.r2_enabled:
        doc.storage_url = DATABASE_UPLOAD
        db.add(DocumentUpload(document_id=doc.id, content=content))
        return
    doc.storage_key, doc.storage_url = upload_file(
        content, doc.file_name, bucket_type="uploads", organization_id=organization_id,
        workspace_id=doc.workspace_id, user_id=doc.user_id, content_type=content_type,
    )


def read_document_upload(db: Session, doc: Document) -> bytes | None:
    # Follow the document's storage mode even when R2 is enabled later. Never
    # derive the database key from a path, metadata or a user-supplied filename.
    if doc.storage_url == DATABASE_UPLOAD:
        original = db.get(DocumentUpload, doc.id)
        return original.content if original else None
    return read_upload(doc.storage_key, doc.storage_url)


def _r2_client():
    endpoint = f"https://{settings.r2_account_id}.r2.cloudflarestorage.com"
    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=settings.r2_access_key_id,
        aws_secret_access_key=settings.r2_secret_access_key,
        config=Config(signature_version="s3v4"),
        region_name="auto",
    )


def upload_file(
    file_bytes: bytes,
    file_name: str,
    bucket_type: str = "uploads",
    organization_id: str = "",
    workspace_id: str = "",
    user_id: str = "",
    content_type: str = "application/octet-stream",
) -> tuple[str, str]:
    """Returns (storage_key, public_url)."""
    ext = Path(file_name).suffix
    if not re.fullmatch(r"\.[a-zA-Z0-9]{1,16}", ext):
        ext = ""
    key = f"{organization_id}/{workspace_id}/{user_id}/{uuid.uuid4()}{ext}"

    bucket_map = {
        "uploads": settings.r2_bucket_uploads,
        "generated": settings.r2_bucket_generated,
        "diagrams": settings.r2_bucket_diagrams,
        "exports": settings.r2_bucket_exports,
    }
    bucket = bucket_map.get(bucket_type, settings.r2_bucket_uploads)

    if settings.r2_enabled:
        client = _r2_client()
        client.put_object(
            Bucket=bucket,
            Key=key,
            Body=file_bytes,
            ContentType=content_type,
            Metadata={
                "organization_id": organization_id,
                "workspace_id": workspace_id,
                "user_id": user_id,
            },
        )
        public_url = f"r2://{bucket}/{key}"
        if bucket_type != "uploads" and settings.r2_public_base_url:
            public_url = f"{settings.r2_public_base_url.rstrip('/')}/{key}"
        return key, public_url

    if bucket_type == "uploads":
        raise RuntimeError("Les imports sans R2 nécessitent une transaction en base.")
    LOCAL_STORAGE.mkdir(parents=True, exist_ok=True)
    local_path = LOCAL_STORAGE / key.replace("/", "_")
    local_path.parent.mkdir(parents=True, exist_ok=True)
    local_path.write_bytes(file_bytes)
    return key, f"file://{local_path}"


def _local_path(key: str) -> Path:
    if not key or "\\" in key or ":" in key or ".." in key:
        raise ValueError("Clé de stockage invalide.")
    path = (LOCAL_STORAGE / key.replace("/", "_")).resolve()
    if path.parent != LOCAL_STORAGE.resolve() or path.is_symlink():
        raise ValueError("Chemin de stockage invalide.")
    return path


def read_upload(key: str, url: str) -> bytes | None:
    if not key:
        return None
    if url.startswith("file://"):
        path = _local_path(key)
        return path.read_bytes() if path.is_file() else None
    if not settings.r2_enabled:
        raise RuntimeError("Stockage R2 indisponible.")
    response = _r2_client().get_object(Bucket=settings.r2_bucket_uploads, Key=key)
    with response["Body"] as stream:
        return stream.read(LEGACY_UPLOAD_LIMIT + 1)


def delete_upload(key: str, url: str, organization_id: str, workspace_id: str, user_id: str) -> None:
    if not key:
        return
    if not key.startswith(f"{organization_id}/{workspace_id}/{user_id}/") or key.count("/") != 3:
        raise ValueError("Le fichier ne correspond pas à cet espace.")
    if url.startswith("file://"):
        _local_path(key).unlink(missing_ok=True)
    elif settings.r2_enabled:
        _r2_client().delete_object(Bucket=settings.r2_bucket_uploads, Key=key)
    else:
        raise RuntimeError("Stockage R2 indisponible.")
