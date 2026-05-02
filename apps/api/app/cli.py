from __future__ import annotations

import asyncio

import typer
from rich.console import Console
from rich.table import Table

from app import __version__
from app.config import settings

app = typer.Typer(
    name="metaomix-cli",
    help="METAOMIX command-line interface — local-first dataset discovery.",
    no_args_is_help=True,
    rich_markup_mode="rich",
)
console = Console()


@app.command()
def version() -> None:
    """Show CLI version."""
    console.print(f"[bold]metaomix-cli[/bold] v{__version__}")


@app.command()
def info() -> None:
    """Display configuration."""
    table = Table(title="metaomix configuration", show_header=True, header_style="bold cyan")
    table.add_column("Key")
    table.add_column("Value")
    table.add_row("env", settings.env)
    table.add_row("api_base_url", settings.api_base_url)
    table.add_row("database_url", "***hidden***")
    table.add_row("ollama_base_url", settings.ollama_base_url)
    table.add_row("embeddings_backend", settings.embeddings_backend)
    table.add_row("embeddings_model", settings.embeddings_model)
    console.print(table)


@app.command()
def ingest(
    source: str = typer.Argument("geo", help="Source: geo, sra, zenodo"),
    term: str = typer.Option(..., "--term", "-t", help="Search term"),
    max_results: int = typer.Option(100, "--max", "-m", help="Max results"),
) -> None:
    """Ingest datasets from a public source."""
    src_norm = source.lower()
    valid = {"geo", "sra", "zenodo", "ena", "expression-atlas", "expression_atlas", "hca"}
    if src_norm not in valid:
        console.print(
            f"[red]Source '{source}' not supported. Choose one of: {', '.join(sorted(valid))}.[/red]"
        )
        raise typer.Exit(2)

    from app.db.session import SessionLocal
    from app.services.ingestion.service import IngestionService

    async def _run() -> int:
        async with SessionLocal() as session:
            svc = IngestionService(session)
            if src_norm == "geo":
                datasets = await svc.ingest_geo_term(term, max_results=max_results)
            elif src_norm == "sra":
                datasets = await svc.ingest_sra_term(term, max_results=max_results)
            elif src_norm == "zenodo":
                datasets = await svc.ingest_zenodo_term(term, max_results=max_results)
            elif src_norm == "ena":
                datasets = await svc.ingest_ena_term(term, max_results=max_results)
            elif src_norm in ("expression-atlas", "expression_atlas"):
                datasets = await svc.ingest_expression_atlas_term(term, max_results=max_results)
            else:  # hca
                datasets = await svc.ingest_hca_term(term, max_results=max_results)
            return len(datasets)

    n = asyncio.run(_run())
    console.print(f"[green]Ingested {n} {src_norm.upper()} records for '{term}'.[/green]")


@app.command()
def score(
    all_: bool = typer.Option(False, "--all", help="Score all datasets"),
    dataset_id: str | None = typer.Option(None, "--id", help="Score one dataset by id"),
) -> None:
    """Compute Opportunity Scores."""
    from uuid import UUID

    from app.db.session import SessionLocal
    from app.services.scoring.service import ScoringService

    async def _run() -> int:
        async with SessionLocal() as session:
            svc = ScoringService(session)
            if all_:
                return await svc.rescore_all()
            if dataset_id:
                await svc.score_by_id(UUID(dataset_id))
                await session.commit()
                return 1
            return 0

    n = asyncio.run(_run())
    console.print(f"[green]Scored {n} dataset(s).[/green]")


@app.command()
def embed(
    all_: bool = typer.Option(False, "--all", help="Embed all datasets"),
    batch_size: int = typer.Option(100, "--batch", help="Batch size"),
) -> None:
    """Compute embeddings."""
    from app.workers.tasks.ai import embed_all

    if all_:
        result = embed_all(batch_size)
        console.print(f"[green]Embedded {result['embedded']} dataset(s).[/green]")
    else:
        console.print("[yellow]Pass --all to embed everything.[/yellow]")


@app.command()
def backup(
    retention_days: int = typer.Option(30, "--retention", help="Days to keep older dumps"),
) -> None:
    """Run pg_dump and upload to MinIO; enforce retention."""
    from app.scripts.backup_postgres import run_backup

    result = run_backup(retention_days=retention_days)
    console.print(result)


@app.command()
def health() -> None:
    """Health check on the running API."""
    import httpx

    try:
        r = httpx.get(f"{settings.api_base_url}/api/v1/health/providers", timeout=5)
        r.raise_for_status()
        console.print(r.json())
    except Exception as exc:
        console.print(f"[red]Health check failed:[/red] {exc}")
        raise typer.Exit(1)


if __name__ == "__main__":
    app()
