from __future__ import annotations

from typing import TYPE_CHECKING

from fastapi import APIRouter, Depends

from app.db.session import get_session
from app.schemas.search import SearchQuery, SearchResponse
from app.services.search.service import SearchService

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/search", tags=["search"])


@router.post("", response_model=SearchResponse)
async def search_datasets(
    query: SearchQuery,
    session: AsyncSession = Depends(get_session),
) -> SearchResponse:
    service = SearchService(session)
    return await service.search(query)
