from __future__ import annotations

import json
from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from fastapi import APIRouter, Depends, status
from fastapi.responses import StreamingResponse

from app.db.session import get_session
from app.errors import NotFoundError
from app.models.dataset import Dataset
from app.models.notebook import Notebook
from app.schemas.common import ApiModel, PagedResponse, PageMeta, Pagination
from app.storage import get_storage

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/notebooks", tags=["notebooks"])


class NotebookListItem(ApiModel):
    id: UUID
    dataset_id: UUID
    title: str
    kind: str
    cell_count: int
    preview_cell_source: str | None
    storage_key: str
    created_at: datetime


class NotebookGenerateRequest(ApiModel):
    dataset_id: UUID
    kind: str = "de"  # de | qc | scrna | microbiome | generic
    parameters: dict = {}


@router.get("", response_model=PagedResponse[NotebookListItem])
async def list_notebooks(
    pagination: Pagination = Depends(),
    dataset_id: UUID | None = None,
    kind: str | None = None,
    session: AsyncSession = Depends(get_session),
) -> PagedResponse[NotebookListItem]:
    from sqlalchemy import func, select

    stmt = select(Notebook)
    count_stmt = select(func.count()).select_from(Notebook)
    if dataset_id is not None:
        stmt = stmt.where(Notebook.dataset_id == dataset_id)
        count_stmt = count_stmt.where(Notebook.dataset_id == dataset_id)
    if kind:
        stmt = stmt.where(Notebook.kind == kind)
        count_stmt = count_stmt.where(Notebook.kind == kind)
    stmt = (
        stmt.order_by(Notebook.created_at.desc())
        .offset(pagination.offset)
        .limit(pagination.limit)
    )
    total = (await session.execute(count_stmt)).scalar_one()
    rows = list((await session.execute(stmt)).scalars().all())
    items = [
        NotebookListItem(
            id=n.id,
            dataset_id=n.dataset_id,
            title=n.title,
            kind=n.kind,
            cell_count=n.cell_count,
            preview_cell_source=n.preview_cell_source,
            storage_key=n.storage_key,
            created_at=n.created_at,
        )
        for n in rows
    ]
    return PagedResponse(
        items=items,
        meta=PageMeta.build(
            page=pagination.page,
            page_size=pagination.page_size,
            total=int(total),
        ),
    )


@router.post("/generate", response_model=NotebookListItem, status_code=status.HTTP_201_CREATED)
async def generate_notebook(
    payload: NotebookGenerateRequest,
    session: AsyncSession = Depends(get_session),
) -> NotebookListItem:
    from sqlalchemy import select

    dataset = (
        (await session.execute(select(Dataset).where(Dataset.id == payload.dataset_id)))
        .scalars()
        .first()
    )
    if dataset is None:
        raise NotFoundError(f"Dataset {payload.dataset_id} not found.")

    nb_payload, preview = _build_notebook(dataset, payload.kind, payload.parameters)
    blob = json.dumps(nb_payload).encode("utf-8")
    storage = await get_storage()
    key = f"notebooks/{dataset.source}-{dataset.external_id}/{payload.kind}-{int(datetime.utcnow().timestamp())}.ipynb"
    await storage.put_object(key, blob, content_type="application/x-ipynb+json")

    notebook = Notebook(
        dataset_id=dataset.id,
        title=f"{payload.kind.upper()} starter — {dataset.source}:{dataset.external_id}",
        kind=payload.kind,
        storage_key=key,
        storage_backend=storage.name,
        cell_count=len(nb_payload.get("cells", [])),
        preview_cell_source=preview,
        parameters=payload.parameters or {},
    )
    session.add(notebook)
    await session.commit()
    await session.refresh(notebook)
    return NotebookListItem(
        id=notebook.id,
        dataset_id=notebook.dataset_id,
        title=notebook.title,
        kind=notebook.kind,
        cell_count=notebook.cell_count,
        preview_cell_source=notebook.preview_cell_source,
        storage_key=notebook.storage_key,
        created_at=notebook.created_at,
    )


@router.get("/{notebook_id}/download")
async def download_notebook(
    notebook_id: UUID,
    session: AsyncSession = Depends(get_session),
):
    from sqlalchemy import select

    nb = (
        (await session.execute(select(Notebook).where(Notebook.id == notebook_id)))
        .scalars()
        .first()
    )
    if nb is None:
        raise NotFoundError(f"Notebook {notebook_id} not found.")
    storage = await get_storage()
    body = await storage.get_object(nb.storage_key)
    # HTTP header values are latin-1; strip non-ASCII from the title before
    # building the filename, otherwise Starlette raises UnicodeEncodeError.
    safe_title = "".join(c if 32 <= ord(c) < 127 and c not in '"\\' else "_" for c in nb.title)
    safe_title = safe_title.strip("_") or f"notebook-{notebook_id}"
    return StreamingResponse(
        iter([body]),
        media_type="application/x-ipynb+json",
        headers={
            "content-disposition": f'attachment; filename="{safe_title}.ipynb"',
        },
    )


def _build_notebook(dataset: Dataset, kind: str, parameters: dict) -> tuple[dict, str]:
    """Return (.ipynb dict, preview cell source) for the requested kind."""
    title_md = (
        f"# {kind.upper()} starter — {dataset.source}:{dataset.external_id}\n\n"
        f"**Dataset:** {dataset.title}\n\n"
        f"**Disease:** {dataset.disease or 'unspecified'}\n"
        f"**Organism:** {dataset.organism or 'unspecified'}\n"
        f"**Samples:** {dataset.sample_count}\n\n"
        f"_Auto-generated by METAOMIX. Edit and re-run cells freely._"
    )
    cells = [_md_cell(title_md)]
    if kind == "de":
        preview = "import pandas as pd\nimport numpy as np\nfrom pydeseq2.dds import DeseqDataSet"
        cells += [
            _code_cell(preview),
            _md_cell("## Load counts\nReplace the path with your own counts matrix."),
            _code_cell(
                "counts = pd.read_csv('counts.csv', index_col=0)\n"
                "metadata = pd.read_csv('metadata.csv', index_col=0)\n"
                "counts.head()"
            ),
            _md_cell("## Differential expression"),
            _code_cell(
                "dds = DeseqDataSet(counts=counts, metadata=metadata, design_factors='condition')\n"
                "dds.deseq2()\n"
                "from pydeseq2.ds import DeseqStats\n"
                "stats = DeseqStats(dds, contrast=('condition', 'case', 'control'))\n"
                "stats.summary()\n"
                "stats.results_df.head()"
            ),
        ]
    elif kind == "qc":
        preview = "import scanpy as sc\nimport anndata as ad"
        cells += [
            _code_cell(preview),
            _code_cell(
                "adata = sc.read_h5ad('your_data.h5ad')\n"
                "sc.pp.calculate_qc_metrics(adata, percent_top=None, log1p=False, inplace=True)\n"
                "sc.pl.violin(adata, ['n_genes_by_counts', 'total_counts', 'pct_counts_mt'], jitter=0.4)"
            ),
        ]
    elif kind == "scrna":
        preview = "import scanpy as sc\nsc.set_figure_params(dpi=80, facecolor='white')"
        cells += [
            _code_cell(preview),
            _code_cell(
                "adata = sc.read_h5ad('input.h5ad')\n"
                "sc.pp.normalize_total(adata, target_sum=1e4)\n"
                "sc.pp.log1p(adata)\n"
                "sc.tl.pca(adata)\n"
                "sc.pp.neighbors(adata)\n"
                "sc.tl.leiden(adata, resolution=0.6)\n"
                "sc.tl.umap(adata)\n"
                "sc.pl.umap(adata, color='leiden')"
            ),
        ]
    elif kind == "microbiome":
        preview = "import skbio\nimport pandas as pd"
        cells += [
            _code_cell(preview),
            _code_cell(
                "table = pd.read_csv('feature-table.csv', index_col=0)\n"
                "from skbio.diversity import alpha_diversity, beta_diversity\n"
                "shannon = alpha_diversity('shannon', table.values, ids=table.index)\n"
                "shannon.head()"
            ),
        ]
    else:
        preview = "# Generic notebook starter\nimport pandas as pd\nimport numpy as np"
        cells += [_code_cell(preview)]
    return {
        "metadata": {
            "kernelspec": {"name": "python3", "display_name": "Python 3"},
            "language_info": {"name": "python"},
            "metaomix": {
                "dataset_id": str(dataset.id),
                "kind": kind,
                "parameters": parameters,
            },
        },
        "nbformat": 4,
        "nbformat_minor": 5,
        "cells": cells,
    }, preview


def _md_cell(source: str) -> dict:
    return {"cell_type": "markdown", "metadata": {}, "source": source}


def _code_cell(source: str) -> dict:
    return {
        "cell_type": "code",
        "metadata": {},
        "execution_count": None,
        "outputs": [],
        "source": source,
    }
