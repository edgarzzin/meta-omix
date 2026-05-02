"""initial schema

Revision ID: a1f2c3d4e5f6
Revises:
Create Date: 2026-05-01 00:00:00.000000

"""

from __future__ import annotations

from typing import TYPE_CHECKING

import sqlalchemy as sa
from alembic import op
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects import postgresql

if TYPE_CHECKING:
    from collections.abc import Sequence

revision: str = "a1f2c3d4e5f6"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"')
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    op.execute("CREATE EXTENSION IF NOT EXISTS unaccent")
    op.execute("CREATE EXTENSION IF NOT EXISTS btree_gin")
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    op.create_table(
        "datasets",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("source", sa.String(32), nullable=False),
        sa.Column("external_id", sa.String(64), nullable=False),
        sa.Column("title", sa.Text, nullable=False),
        sa.Column("summary", sa.Text, nullable=True),
        sa.Column("organism", sa.String(128), nullable=True),
        sa.Column("disease", sa.String(256), nullable=True),
        sa.Column("disease_category", sa.String(64), nullable=True),
        sa.Column("tissue", sa.String(128), nullable=True),
        sa.Column("data_type", sa.String(64), nullable=True),
        sa.Column("platform", sa.String(256), nullable=True),
        sa.Column("year", sa.Integer, nullable=True),
        sa.Column("sample_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column(
            "raw_data_available", sa.Boolean, nullable=False, server_default=sa.text("false")
        ),
        sa.Column(
            "processed_data_available", sa.Boolean, nullable=False, server_default=sa.text("false")
        ),
        sa.Column("citations_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("papers_derived_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("sample_score", sa.Float, nullable=True),
        sa.Column("metadata_quality_score", sa.Float, nullable=True),
        sa.Column("underexploration_score", sa.Float, nullable=True),
        sa.Column("disease_relevance_score", sa.Float, nullable=True),
        sa.Column("data_type_score", sa.Float, nullable=True),
        sa.Column("recency_score", sa.Float, nullable=True),
        sa.Column("opportunity_score", sa.Float, nullable=True),
        sa.Column("difficulty_score", sa.Float, nullable=True),
        sa.Column("score_explanation", sa.Text, nullable=True),
        sa.Column("why_interesting", sa.Text, nullable=True),
        sa.Column("why_underexplored", sa.Text, nullable=True),
        sa.Column(
            "suggested_analyses", postgresql.ARRAY(sa.String), nullable=False, server_default="{}"
        ),
        sa.Column("limitations", sa.Text, nullable=True),
        sa.Column("metadata_raw", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column("metadata_normalized", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column("ontology_terms", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column("embedding", Vector(768), nullable=True),
        sa.Column("embedding_model", sa.String(128), nullable=True),
        sa.Column("embedding_provider", sa.String(64), nullable=True),
        sa.Column("embedded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("source_url", sa.Text, nullable=True),
        sa.Column("raw_files_url", sa.Text, nullable=True),
        sa.Column(
            "search_vector",
            postgresql.TSVECTOR,
            sa.Computed(
                "setweight(to_tsvector('metaomix_english', coalesce(title, '')), 'A') || "
                "setweight(to_tsvector('metaomix_english', coalesce(summary, '')), 'B') || "
                "setweight(to_tsvector('metaomix_english', coalesce(disease, '')), 'C')",
                persisted=True,
            ),
        ),
        sa.Column("indexed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.PrimaryKeyConstraint("id", name="pk_datasets"),
        sa.UniqueConstraint("source", "external_id", name="uq_datasets_source_external_id"),
    )
    op.create_index("ix_datasets_organism", "datasets", ["organism"])
    op.create_index("ix_datasets_data_type", "datasets", ["data_type"])
    op.create_index("ix_datasets_year", "datasets", ["year"])
    op.create_index("ix_datasets_opportunity_score", "datasets", ["opportunity_score"])
    op.execute("CREATE INDEX ix_datasets_disease_trgm ON datasets USING gin (disease gin_trgm_ops)")
    op.execute("CREATE INDEX ix_datasets_title_trgm ON datasets USING gin (title gin_trgm_ops)")
    op.execute("CREATE INDEX ix_datasets_search_vector ON datasets USING gin (search_vector)")
    op.execute(
        "CREATE INDEX ix_datasets_embedding_hnsw ON datasets USING hnsw (embedding vector_cosine_ops) "
        "WITH (m = 16, ef_construction = 64)"
    )

    op.create_table(
        "samples",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("external_id", sa.String(64), nullable=False),
        sa.Column("title", sa.Text, nullable=True),
        sa.Column("organism", sa.String(128), nullable=True),
        sa.Column("tissue", sa.String(128), nullable=True),
        sa.Column("cell_type", sa.String(128), nullable=True),
        sa.Column("condition", sa.String(128), nullable=True),
        sa.Column("treatment", sa.String(256), nullable=True),
        sa.Column("age", sa.String(64), nullable=True),
        sa.Column("sex", sa.String(16), nullable=True),
        sa.Column("metadata_raw", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.PrimaryKeyConstraint("id", name="pk_samples"),
        sa.ForeignKeyConstraint(
            ["dataset_id"],
            ["datasets.id"],
            name="fk_samples_dataset_id_datasets",
            ondelete="CASCADE",
        ),
        sa.UniqueConstraint("dataset_id", "external_id", name="uq_samples_dataset_id_external_id"),
    )
    op.create_index("ix_samples_external_id", "samples", ["external_id"])

    op.create_table(
        "papers",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("pmid", sa.String(32), nullable=False),
        sa.Column("doi", sa.String(128), nullable=True),
        sa.Column("title", sa.Text, nullable=False),
        sa.Column("abstract", sa.Text, nullable=True),
        sa.Column("journal", sa.String(256), nullable=True),
        sa.Column("year", sa.Integer, nullable=True),
        sa.Column("authors", postgresql.ARRAY(sa.String), nullable=False, server_default="{}"),
        sa.Column("mesh_terms", postgresql.ARRAY(sa.String), nullable=False, server_default="{}"),
        sa.Column("citations_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("relative_citation_ratio", sa.Float, nullable=True),
        sa.Column("embedding", Vector(768), nullable=True),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.PrimaryKeyConstraint("id", name="pk_papers"),
        sa.UniqueConstraint("pmid", name="uq_papers_pmid"),
    )
    op.create_index("ix_papers_year", "papers", ["year"])
    op.create_index("ix_papers_doi", "papers", ["doi"])

    op.create_table(
        "dataset_paper_link",
        sa.Column("dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("paper_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("relation", sa.String(32), nullable=False, server_default="mentions"),
        sa.PrimaryKeyConstraint("dataset_id", "paper_id", name="pk_dataset_paper_link"),
        sa.ForeignKeyConstraint(
            ["dataset_id"],
            ["datasets.id"],
            name="fk_dataset_paper_link_dataset_id_datasets",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["paper_id"],
            ["papers.id"],
            name="fk_dataset_paper_link_paper_id_papers",
            ondelete="CASCADE",
        ),
    )

    op.create_table(
        "dataset_tags",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("tag", sa.String(128), nullable=False),
        sa.Column("namespace", sa.String(64), nullable=True),
        sa.PrimaryKeyConstraint("id", name="pk_dataset_tags"),
        sa.ForeignKeyConstraint(
            ["dataset_id"],
            ["datasets.id"],
            name="fk_dataset_tags_dataset_id_datasets",
            ondelete="CASCADE",
        ),
        sa.UniqueConstraint("dataset_id", "tag", name="uq_dataset_tags_dataset_id_tag"),
    )
    op.create_index("ix_dataset_tags_tag", "dataset_tags", ["tag"])

    op.create_table(
        "score_breakdowns",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("sample_score", sa.Float, nullable=False),
        sa.Column("metadata_quality_score", sa.Float, nullable=False),
        sa.Column("underexploration_score", sa.Float, nullable=False),
        sa.Column("disease_relevance_score", sa.Float, nullable=False),
        sa.Column("data_type_score", sa.Float, nullable=False),
        sa.Column("recency_score", sa.Float, nullable=False),
        sa.Column("final_score", sa.Float, nullable=False),
        sa.Column("weights", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column("components", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column("explanation", sa.Text, nullable=True),
        sa.Column("formula_version", sa.String(16), nullable=False, server_default="v1"),
        sa.Column(
            "computed_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.PrimaryKeyConstraint("id", name="pk_score_breakdowns"),
        sa.ForeignKeyConstraint(
            ["dataset_id"],
            ["datasets.id"],
            name="fk_score_breakdowns_dataset_id_datasets",
            ondelete="CASCADE",
        ),
    )
    op.create_index("ix_score_breakdowns_dataset_id", "score_breakdowns", ["dataset_id"])
    op.create_index("ix_score_breakdowns_computed_at", "score_breakdowns", ["computed_at"])

    op.create_table(
        "collections",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("name", sa.String(256), nullable=False),
        sa.Column("slug", sa.String(256), nullable=False),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("color", sa.String(16), nullable=True),
        sa.Column("icon", sa.String(64), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.PrimaryKeyConstraint("id", name="pk_collections"),
        sa.UniqueConstraint("slug", name="uq_collections_slug"),
    )
    op.create_index("ix_collections_name", "collections", ["name"])

    op.create_table(
        "collection_items",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("collection_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("position", sa.Integer, nullable=False, server_default="0"),
        sa.Column("note", sa.Text, nullable=True),
        sa.Column(
            "added_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.PrimaryKeyConstraint("id", name="pk_collection_items"),
        sa.ForeignKeyConstraint(
            ["collection_id"],
            ["collections.id"],
            name="fk_collection_items_collection_id_collections",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["dataset_id"],
            ["datasets.id"],
            name="fk_collection_items_dataset_id_datasets",
            ondelete="CASCADE",
        ),
        sa.UniqueConstraint(
            "collection_id", "dataset_id", name="uq_collection_items_collection_dataset"
        ),
    )
    op.create_index(
        "ix_collection_items_position", "collection_items", ["collection_id", "position"]
    )

    op.create_table(
        "reports",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("title", sa.String(512), nullable=False),
        sa.Column("body_markdown", sa.Text, nullable=False),
        sa.Column("summary", sa.Text, nullable=True),
        sa.Column("provider", sa.String(64), nullable=False),
        sa.Column("model", sa.String(128), nullable=False),
        sa.Column("seed", sa.Integer, nullable=True),
        sa.Column("prompt_hash", sa.String(64), nullable=True),
        sa.Column("response_hash", sa.String(64), nullable=True),
        sa.Column("parameters", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column("sections", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.PrimaryKeyConstraint("id", name="pk_reports"),
        sa.ForeignKeyConstraint(
            ["dataset_id"],
            ["datasets.id"],
            name="fk_reports_dataset_id_datasets",
            ondelete="CASCADE",
        ),
    )
    op.create_index("ix_reports_dataset_id", "reports", ["dataset_id"])
    op.create_index("ix_reports_created_at", "reports", ["created_at"])

    op.create_table(
        "user_secrets",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("domain", sa.String(64), nullable=False),
        sa.Column("label", sa.String(128), nullable=False),
        sa.Column("masked_hint", sa.String(64), nullable=True),
        sa.Column("ciphertext", sa.LargeBinary, nullable=False),
        sa.Column("nonce", sa.LargeBinary, nullable=False),
        sa.Column("aad", sa.LargeBinary, nullable=False),
        sa.Column("extra", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default=sa.text("true")),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column("rotated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id", name="pk_user_secrets"),
        sa.UniqueConstraint("domain", "label", name="uq_user_secrets_domain_label"),
    )
    op.create_index("ix_user_secrets_domain", "user_secrets", ["domain"])

    op.create_table(
        "audit_logs",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("event", sa.String(128), nullable=False),
        sa.Column("actor", sa.String(128), nullable=True),
        sa.Column("target_type", sa.String(64), nullable=True),
        sa.Column("target_id", sa.String(128), nullable=True),
        sa.Column("payload", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column("success", sa.Boolean, nullable=False, server_default=sa.text("true")),
        sa.Column("message", sa.Text, nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.PrimaryKeyConstraint("id", name="pk_audit_logs"),
    )
    op.create_index("ix_audit_logs_event", "audit_logs", ["event"])
    op.create_index("ix_audit_logs_actor", "audit_logs", ["actor"])
    op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"])


def downgrade() -> None:
    op.drop_table("audit_logs")
    op.drop_table("user_secrets")
    op.drop_table("reports")
    op.drop_table("collection_items")
    op.drop_table("collections")
    op.drop_table("score_breakdowns")
    op.drop_table("dataset_tags")
    op.drop_table("dataset_paper_link")
    op.drop_table("papers")
    op.drop_table("samples")
    op.drop_table("datasets")
