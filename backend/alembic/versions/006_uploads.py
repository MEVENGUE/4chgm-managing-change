"""Keep document originals in the database when object storage is unavailable."""
from alembic import op
import sqlalchemy as sa

revision = "006_uploads"
down_revision = "005_oidc"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "document_uploads",
        sa.Column("document_id", sa.String(36), sa.ForeignKey("documents.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("content", sa.LargeBinary(), nullable=False),
        sa.CheckConstraint("length(content) BETWEEN 1 AND 4194304", name="ck_document_upload_size"),
    )


def downgrade() -> None:
    if op.get_bind().execute(sa.text("SELECT 1 FROM document_uploads LIMIT 1")).first():
        raise RuntimeError("Migrez les fichiers vers un stockage durable avant de revenir à la révision 005.")
    op.drop_table("document_uploads")
