from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import httpx
import structlog
from tenacity import (
    AsyncRetrying,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

from app.errors import ExternalServiceError
from app.services.ingestion.rate_limit import TokenBucket

logger = structlog.get_logger("metaomix.ingestion.open_targets")

OPEN_TARGETS_GRAPHQL = "https://api.platform.opentargets.org/api/v4/graphql"


_DISEASE_QUERY = """
query DiseaseAssociations($efoId: String!, $size: Int!) {
  disease(efoId: $efoId) {
    id
    name
    description
    therapeuticAreas { id name }
    associatedTargets(page: { index: 0, size: $size }) {
      count
      rows {
        score
        target {
          id
          approvedSymbol
          approvedName
          biotype
        }
        datatypeScores {
          id
          score
        }
        datasourceScores {
          id
          score
        }
      }
    }
  }
}
"""

_DISEASE_SEARCH_QUERY = """
query SearchDisease($q: String!, $size: Int!) {
  search(queryString: $q, entityNames: ["disease"], page: { index: 0, size: $size }) {
    hits {
      id
      name
      entity
      description
      object {
        ... on Disease {
          id
          name
          description
          therapeuticAreas { id name }
        }
      }
    }
  }
}
"""

_TARGET_QUERY = """
query TargetDiseases($ensemblId: String!, $size: Int!) {
  target(ensemblId: $ensemblId) {
    id
    approvedSymbol
    approvedName
    biotype
    associatedDiseases(page: { index: 0, size: $size }) {
      count
      rows {
        score
        disease {
          id
          name
        }
      }
    }
  }
}
"""


@dataclass(slots=True)
class OpenTargetsAssociation:
    target_id: str
    target_symbol: str
    target_name: str | None
    biotype: str | None
    overall_score: float
    genetic_score: float | None
    rna_expression_score: float | None
    raw: dict[str, Any] = field(default_factory=dict)


@dataclass(slots=True)
class OpenTargetsDisease:
    efo_id: str
    name: str
    description: str | None
    therapeutic_areas: list[str]
    associations: list[OpenTargetsAssociation]
    raw: dict[str, Any] = field(default_factory=dict)


class OpenTargetsClient:
    """Client for the Open Targets Platform GraphQL API.

    https://platform-docs.opentargets.org/data-access/graphql-api

    The platform exposes target-disease associations with multiple data type
    scores (genetic, somatic mutation, drug, RNA expression, animal model).
    We surface them as Dataset enrichments under `metadata_normalized`.
    """

    def __init__(
        self,
        *,
        endpoint: str | None = None,
        rate_per_second: float = 5.0,
    ) -> None:
        self._endpoint = endpoint or OPEN_TARGETS_GRAPHQL
        self._bucket = TokenBucket(rate_per_second=rate_per_second, capacity=rate_per_second)
        self._client = httpx.AsyncClient(
            timeout=httpx.Timeout(60.0, connect=15.0),
            headers={
                "user-agent": "metaomix/0.1.0 (+https://metaomix.org)",
                "content-type": "application/json",
                "accept": "application/json",
            },
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def __aenter__(self) -> OpenTargetsClient:
        return self

    async def __aexit__(self, *_: Any) -> None:
        await self.close()

    async def _gql(self, query: str, variables: dict[str, Any]) -> dict[str, Any]:
        await self._bucket.take()
        payload = {"query": query, "variables": variables}
        try:
            async for attempt in AsyncRetrying(
                retry=retry_if_exception_type(
                    (httpx.ConnectError, httpx.ReadTimeout, httpx.RemoteProtocolError)
                ),
                wait=wait_exponential(multiplier=1, min=1, max=8),
                stop=stop_after_attempt(3),
                reraise=True,
            ):
                with attempt:
                    response = await self._client.post(self._endpoint, json=payload)
                    if response.status_code == 429:
                        raise httpx.ReadTimeout("rate limited", request=response.request)
                    response.raise_for_status()
        except httpx.HTTPError as exc:
            raise ExternalServiceError(
                f"Open Targets call failed: {exc}",
                details={"endpoint": self._endpoint, "variables": variables},
                cause=exc,
            ) from exc
        body = response.json()
        if body.get("errors"):
            raise ExternalServiceError(
                "Open Targets GraphQL errors",
                details={"errors": body["errors"]},
            )
        return body.get("data", {})

    async def fetch_disease(self, efo_id: str, *, size: int = 25) -> OpenTargetsDisease | None:
        data = await self._gql(_DISEASE_QUERY, {"efoId": efo_id, "size": max(1, min(size, 200))})
        node = data.get("disease")
        if node is None:
            return None
        return self._parse_disease(node)

    async def search_disease(
        self,
        term: str,
        *,
        max_results: int = 5,
    ) -> list[OpenTargetsDisease]:
        data = await self._gql(
            _DISEASE_SEARCH_QUERY, {"q": term, "size": max(1, min(max_results, 25))}
        )
        hits = data.get("search", {}).get("hits", [])
        out: list[OpenTargetsDisease] = []
        for hit in hits:
            obj = hit.get("object") or hit
            out.append(
                OpenTargetsDisease(
                    efo_id=obj.get("id", ""),
                    name=obj.get("name") or hit.get("name") or "",
                    description=obj.get("description") or hit.get("description"),
                    therapeutic_areas=[
                        ta.get("name", "") for ta in (obj.get("therapeuticAreas") or [])
                    ],
                    associations=[],
                    raw=hit,
                )
            )
        return out

    async def fetch_target(self, ensembl_id: str, *, size: int = 25) -> dict[str, Any] | None:
        data = await self._gql(_TARGET_QUERY, {"ensemblId": ensembl_id, "size": size})
        return data.get("target")

    async def fetch_term(
        self,
        term: str,
        *,
        max_results: int = 25,
    ) -> list[OpenTargetsDisease]:
        if term.startswith("EFO_") or term.startswith("MONDO_") or term.startswith("HP_"):
            single = await self.fetch_disease(term, size=max_results)
            return [single] if single else []
        # search returns disease nodes; fetch first one with full associations
        candidates = await self.search_disease(term, max_results=3)
        out: list[OpenTargetsDisease] = []
        for c in candidates:
            full = await self.fetch_disease(c.efo_id, size=max_results)
            if full is not None:
                out.append(full)
        return out

    @staticmethod
    def _parse_disease(node: dict[str, Any]) -> OpenTargetsDisease:
        rows = node.get("associatedTargets", {}).get("rows") or []
        associations: list[OpenTargetsAssociation] = []
        for row in rows:
            target = row.get("target") or {}
            datatype_scores = {
                d.get("id"): float(d.get("score") or 0.0)
                for d in row.get("datatypeScores") or []
            }
            associations.append(
                OpenTargetsAssociation(
                    target_id=target.get("id", ""),
                    target_symbol=target.get("approvedSymbol", ""),
                    target_name=target.get("approvedName"),
                    biotype=target.get("biotype"),
                    overall_score=float(row.get("score") or 0.0),
                    genetic_score=datatype_scores.get("genetic_association"),
                    rna_expression_score=datatype_scores.get("rna_expression"),
                    raw=row,
                )
            )
        return OpenTargetsDisease(
            efo_id=node.get("id", ""),
            name=node.get("name", ""),
            description=node.get("description"),
            therapeutic_areas=[ta.get("name", "") for ta in (node.get("therapeuticAreas") or [])],
            associations=associations,
            raw=node,
        )
