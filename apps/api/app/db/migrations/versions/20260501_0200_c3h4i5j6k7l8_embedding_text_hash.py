"""embedding text hash columns for incremental re-embedding

Revision ID: c3h4i5j6k7l8
Revises: b2g3h4i5j6k7
Create Date: 2026-05-01 02:00:00.000000

"""

from __future__ import annotations

from typing import TYPE_CHECKING

import sqlalchemy as sa
from alembic import op

if TYPE_CHECKING:
    from collections.abc import Sequence

revision: str = "c3h4i5j6k7l8"
down_revision: str | None = "b2g3h4i5j6k7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "datasets",
        sa.Column("embedding_text_hash", sa.String(64), nullable=True),
    )
    op.add_column(
        "papers",
        sa.Column("embedding_text_hash", sa.String(64), nullable=True),
    )
    op.create_index(
        "ix_datasets_embedding_text_hash",
        "datasets",
        ["embedding_text_hash"],
    )
    op.create_index(
        "ix_papers_embedding_text_hash",
        "papers",
        ["embedding_text_hash"],
    )


def downgrade() -> None:
    op.drop_index("ix_datasets_embedding_text_hash", table_name="datasets")
    op.drop_index("ix_papers_embedding_text_hash", table_name="papers")
    op.drop_column("datasets", "embedding_text_hash")
    op.drop_column("papers", "embedding_text_hash")
