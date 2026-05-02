from __future__ import annotations

from uuid import UUID, uuid4

from sqlalchemy import DateTime, MetaData, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import mapped_column


def uuid_pk():
    return mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)


def created_at():
    return mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


def updated_at():
    return mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )


def jsonb_field(*, default=dict, server_default: str = "{}"):
    return mapped_column(JSONB, nullable=False, default=default, server_default=server_default)


__all__ = [
    "JSONB",
    "PGUUID",
    "UUID",
    "DateTime",
    "MetaData",
    "created_at",
    "func",
    "jsonb_field",
    "mapped_column",
    "updated_at",
    "uuid_pk",
]

NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}

metadata = MetaData(naming_convention=NAMING_CONVENTION)
