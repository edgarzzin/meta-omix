from __future__ import annotations

from typing import TYPE_CHECKING
from uuid import UUID

from fastapi import APIRouter, Depends, status
from pydantic import Field
from slugify import slugify  # provided by python-slugify
from sqlalchemy import select

from app.db.session import get_session
from app.errors import NotFoundError
from app.models.collection import Collection, CollectionItem
from app.models.dataset import Dataset
from app.schemas.common import ApiModel

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/collections", tags=["collections"])


class CollectionRead(ApiModel):
    id: UUID
    name: str
    slug: str
    description: str | None
    color: str | None
    icon: str | None
    item_count: int


class CollectionCreate(ApiModel):
    name: str = Field(min_length=1, max_length=256)
    description: str | None = None
    color: str | None = None
    icon: str | None = None


class CollectionItemCreate(ApiModel):
    dataset_id: UUID
    note: str | None = None


@router.get("", response_model=list[CollectionRead])
async def list_collections(session: AsyncSession = Depends(get_session)) -> list[CollectionRead]:
    rows = (await session.execute(select(Collection).order_by(Collection.name))).scalars().all()
    return [
        CollectionRead(
            id=c.id,
            name=c.name,
            slug=c.slug,
            description=c.description,
            color=c.color,
            icon=c.icon,
            item_count=len(c.items),
        )
        for c in rows
    ]


@router.post("", response_model=CollectionRead, status_code=status.HTTP_201_CREATED)
async def create_collection(
    payload: CollectionCreate,
    session: AsyncSession = Depends(get_session),
) -> CollectionRead:
    slug = slugify(payload.name)
    collection = Collection(
        name=payload.name,
        slug=slug,
        description=payload.description,
        color=payload.color,
        icon=payload.icon,
    )
    session.add(collection)
    await session.commit()
    await session.refresh(collection)
    return CollectionRead(
        id=collection.id,
        name=collection.name,
        slug=collection.slug,
        description=collection.description,
        color=collection.color,
        icon=collection.icon,
        item_count=0,
    )


@router.post("/{collection_id}/items", status_code=status.HTTP_201_CREATED)
async def add_to_collection(
    collection_id: UUID,
    payload: CollectionItemCreate,
    session: AsyncSession = Depends(get_session),
) -> dict:
    coll = (
        (await session.execute(select(Collection).where(Collection.id == collection_id)))
        .scalars()
        .first()
    )
    if coll is None:
        raise NotFoundError("Collection not found.")
    ds = (
        (await session.execute(select(Dataset).where(Dataset.id == payload.dataset_id)))
        .scalars()
        .first()
    )
    if ds is None:
        raise NotFoundError("Dataset not found.")
    item = CollectionItem(
        collection_id=coll.id,
        dataset_id=ds.id,
        position=len(coll.items),
        note=payload.note,
    )
    session.add(item)
    await session.commit()
    return {"id": str(item.id)}


@router.delete("/{collection_id}/items/{dataset_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_from_collection(
    collection_id: UUID,
    dataset_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> None:
    stmt = select(CollectionItem).where(
        CollectionItem.collection_id == collection_id,
        CollectionItem.dataset_id == dataset_id,
    )
    item = (await session.execute(stmt)).scalars().first()
    if item is None:
        raise NotFoundError("Collection item not found.")
    await session.delete(item)
    await session.commit()


class CollectionDetail(ApiModel):
    id: UUID
    name: str
    slug: str
    description: str | None
    color: str | None
    icon: str | None
    items: list[dict]


class ReorderRequest(ApiModel):
    dataset_ids: list[UUID]


@router.get("/{collection_id}", response_model=CollectionDetail)
async def get_collection(
    collection_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> CollectionDetail:
    coll = (
        (await session.execute(select(Collection).where(Collection.id == collection_id)))
        .scalars()
        .first()
    )
    if coll is None:
        raise NotFoundError("Collection not found.")
    return CollectionDetail(
        id=coll.id,
        name=coll.name,
        slug=coll.slug,
        description=coll.description,
        color=coll.color,
        icon=coll.icon,
        items=[
            {
                "id": str(item.id),
                "position": item.position,
                "note": item.note,
                "dataset": {
                    "id": str(item.dataset.id),
                    "source": item.dataset.source,
                    "external_id": item.dataset.external_id,
                    "title": item.dataset.title,
                    "opportunity_score": item.dataset.opportunity_score,
                    "disease": item.dataset.disease,
                },
            }
            for item in coll.items
        ],
    )


@router.put("/{collection_id}/order", status_code=status.HTTP_204_NO_CONTENT)
async def reorder_collection(
    collection_id: UUID,
    payload: ReorderRequest,
    session: AsyncSession = Depends(get_session),
) -> None:
    coll = (
        (await session.execute(select(Collection).where(Collection.id == collection_id)))
        .scalars()
        .first()
    )
    if coll is None:
        raise NotFoundError("Collection not found.")
    by_dataset = {i.dataset_id: i for i in coll.items}
    for idx, ds_id in enumerate(payload.dataset_ids):
        item = by_dataset.get(ds_id)
        if item is not None:
            item.position = idx
    await session.commit()


@router.delete("/{collection_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_collection(
    collection_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> None:
    coll = (
        (await session.execute(select(Collection).where(Collection.id == collection_id)))
        .scalars()
        .first()
    )
    if coll is None:
        raise NotFoundError("Collection not found.")
    await session.delete(coll)
    await session.commit()


@router.get("/{collection_id}/export.json")
async def export_collection(
    collection_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> dict:
    coll = (
        (await session.execute(select(Collection).where(Collection.id == collection_id)))
        .scalars()
        .first()
    )
    if coll is None:
        raise NotFoundError("Collection not found.")
    return {
        "schema_version": 1,
        "exported_at": _iso_now(),
        "collection": {
            "id": str(coll.id),
            "name": coll.name,
            "slug": coll.slug,
            "description": coll.description,
            "color": coll.color,
            "icon": coll.icon,
        },
        "items": [
            {
                "position": item.position,
                "note": item.note,
                "dataset": {
                    "source": item.dataset.source,
                    "external_id": item.dataset.external_id,
                    "title": item.dataset.title,
                    "disease": item.dataset.disease,
                    "organism": item.dataset.organism,
                    "data_type": item.dataset.data_type,
                    "opportunity_score": item.dataset.opportunity_score,
                },
            }
            for item in sorted(coll.items, key=lambda i: i.position)
        ],
    }


def _iso_now() -> str:
    from datetime import UTC, datetime

    return datetime.now(UTC).isoformat()
