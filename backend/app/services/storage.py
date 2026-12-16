"""Cloudflare R2 (S3-compatible) file storage with local fallback."""

from __future__ import annotations

import re
import uuid
from pathlib import Path

import boto3
from botocore.client import Config

from app.config import get_settings

settings = get_settings()
LOCAL_STORAGE = Path(__file__).resolve().parents[2] / "storage"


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
        return stream.read(10 * 1024 * 1024 + 1)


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
