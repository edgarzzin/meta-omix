"""notebooks table

Revision ID: d4i5j6k7l8m9
Revises: c3h4i5j6k7l8
Create Date: 2026-05-01 03:00:00.000000

"""

from __future__ import annotations

from typing import TYPE_CHECKING

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

if TYPE_CHECKING:
    from collections.abc import Sequence

revision: str = "d4i5j6k7l8m9"
down_revision: str | None = "c3h4i5j6k7l8"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "notebooks",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column(
            "dataset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("datasets.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("title", sa.String(256), nullable=False),
        sa.Column("kind", sa.String(32), nullable=False, server_default="generic"),
        sa.Column("storage_key", sa.String(512), nullable=False),
        sa.Column("storage_backend", sa.String(32), nullable=False, server_default="minio"),
        sa.Column("cell_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("preview_cell_source", sa.Text, nullable=True),
        sa.Column("parameters", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_notebooks_dataset_id", "notebooks", ["dataset_id"])
    op.create_index("ix_notebooks_kind", "notebooks", ["kind"])
    op.create_index("ix_notebooks_created_at", "notebooks", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_notebooks_created_at", table_name="notebooks")
    op.drop_index("ix_notebooks_kind", table_name="notebooks")
    op.drop_index("ix_notebooks_dataset_id", table_name="notebooks")
    op.drop_table("notebooks")
