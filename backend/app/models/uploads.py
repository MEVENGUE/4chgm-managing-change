"""Original files stay separate from the metadata and snippets returned by lists."""
from sqlalchemy import CheckConstraint, ForeignKey, LargeBinary
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base

MAX_UPLOAD_BYTES = 4 * 1024 * 1024


class DocumentUpload(Base):
    __tablename__ = "document_uploads"
    __table_args__ = (
        CheckConstraint(f"length(content) BETWEEN 1 AND {MAX_UPLOAD_BYTES}", name="ck_document_upload_size"),
    )

    document_id: Mapped[str] = mapped_column(ForeignKey("documents.id", ondelete="CASCADE"), primary_key=True)
    content: Mapped[bytes] = mapped_column(LargeBinary)
