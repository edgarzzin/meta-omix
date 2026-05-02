# metaomix-api

FastAPI backend for METAOMIX. See root [`README.md`](../../README.md) and [`STACK.md`](../../STACK.md) for the broader architecture.

## Local development (without Docker)

```bash
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000
# In separate terminals:
uv run celery -A app.workers.celery_app worker --loglevel=info
uv run celery -A app.workers.celery_app beat --loglevel=info --scheduler=redbeat.RedBeatScheduler
```

## CLI

```bash
uv run metaomix-cli --help
uv run metaomix-cli ingest geo --term "alzheimer disease" --max 100
uv run metaomix-cli score --all
uv run metaomix-cli embed --all
```

## Tests

```bash
uv run pytest                       # all tests
uv run pytest -m "not integration"  # unit only
uv run pytest --cov=app             # with coverage
```

## Layout

```
app/
├── main.py            ASGI entrypoint
├── config.py          Settings (pydantic-settings)
├── errors.py          AppError hierarchy
├── logging.py         structlog config
├── routes/            HTTP routes
├── schemas/           Pydantic v2 models
├── models/            SQLAlchemy 2 declarative
├── services/          Domain logic
│   ├── ingestion/
│   ├── scoring/
│   ├── search/
│   └── reports/
├── ai/                Embeddings, NER, providers
├── bio/               Bioinformatics wrappers
├── settings_store/    BYOK encryption
├── workers/           Celery tasks
├── db/                Session, migrations
├── observability/     OpenTelemetry, Prometheus
├── cli.py             Typer CLI
└── tests/
```
