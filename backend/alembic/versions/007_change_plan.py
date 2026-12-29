"""Store an optional, versioned change plan on each project."""

from alembic import op
import sqlalchemy as sa

revision = "007_change_plan"
down_revision = "006_uploads"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("change_plan", sa.JSON(none_as_null=True), nullable=True))


def downgrade() -> None:
    if op.get_bind().execute(sa.text("SELECT 1 FROM projects WHERE change_plan IS NOT NULL LIMIT 1")).first():
        raise RuntimeError("Migrez les plans de changement avant de revenir à la révision 006.")
    op.drop_column("projects", "change_plan")
