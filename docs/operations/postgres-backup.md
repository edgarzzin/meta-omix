# Postgres backup & restore

> METAOMIX runs a nightly `pg_dump` to the active object-storage backend
> (MinIO by default). Default retention is 30 days. This document covers
> manual operation and the disaster-recovery procedure.

## Backup

### Automatic — Celery Beat

The `app.workers.tasks.maintenance.backup_postgres` task is registered with
the `RedBeat` schedule under the key `backup-postgres-nightly`. It runs
every 24h with `retention_days=30`. No manual intervention is required.

### Manual — CLI

```bash
docker compose exec api uv run metaomix-cli backup --retention 30
```

The CLI shells out to the container's `pg_dump` (the API image installs
`postgresql-client`). On success it prints a JSON summary:

```json
{
  "key": "backups/postgres/metaomix-20260501T140000Z.dump",
  "size_bytes": 12482560,
  "retention_days": 30,
  "deleted_old": 1
}
```

## Restore

> All steps assume `docker compose` is up.

1. **Identify the dump key.** List backups with the MinIO client:

   ```bash
   docker compose exec minio \
     mc ls --recursive local/metaomix/backups/postgres
   ```

2. **Stage it locally.**

   ```bash
   docker compose exec minio \
     mc cp local/metaomix/backups/postgres/metaomix-20260501T140000Z.dump /tmp/restore.dump
   docker compose cp minio:/tmp/restore.dump ./restore.dump
   docker compose cp ./restore.dump postgres:/tmp/restore.dump
   ```

3. **Drop and recreate the database.** This is destructive — confirm the
   target before running.

   ```bash
   docker compose exec postgres psql -U metaomix -d postgres \
     -c 'DROP DATABASE IF EXISTS metaomix;'
   docker compose exec postgres psql -U metaomix -d postgres \
     -c 'CREATE DATABASE metaomix OWNER metaomix;'
   ```

4. **Restore.**

   ```bash
   docker compose exec postgres pg_restore \
     --clean --if-exists --no-owner --no-acl \
     -U metaomix -d metaomix /tmp/restore.dump
   ```

5. **Verify.**

   ```bash
   docker compose exec api uv run alembic current
   docker compose exec api uv run python -c \
     "from app.db.session import SessionLocal; \
      import asyncio; \
      async def n(): \
          async with SessionLocal() as s: \
              from sqlalchemy import text; \
              r = await s.execute(text('select count(*) from datasets')); \
              print('datasets:', r.scalar_one()); \
      asyncio.run(n())"
   ```

## Smoke test in CI

`tests/test_backup_postgres.py` mocks the `subprocess.run` call and the
storage backend, then asserts that `_async_backup` uploads the dump under
the expected key prefix and enforces retention. The test does **not** spin
up real Postgres — that path is exercised manually before each release per
this runbook.
