"""paper embedding hnsw index + dataset additional fields

Revision ID: b2g3h4i5j6k7
Revises: a1f2c3d4e5f6
Create Date: 2026-05-01 01:00:00.000000

"""

from __future__ import annotations

from typing import TYPE_CHECKING

from alembic import op

if TYPE_CHECKING:
    from collections.abc import Sequence

revision: str = "b2g3h4i5j6k7"
down_revision: str | None = "a1f2c3d4e5f6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_papers_embedding_hnsw "
        "ON papers USING hnsw (embedding vector_cosine_ops) "
        "WITH (m = 16, ef_construction = 64)"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_papers_embedding_hnsw")
