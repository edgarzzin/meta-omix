-- Extensions required by METAOMIX
-- Executed on first Postgres startup (docker-entrypoint-initdb.d)

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS btree_gin;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
CREATE EXTENSION IF NOT EXISTS vector;

-- Optimization for full-text search (idempotent: only creates if not present)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_ts_config WHERE cfgname = 'metaomix_english'
    ) THEN
        CREATE TEXT SEARCH CONFIGURATION metaomix_english (COPY = english);
        ALTER TEXT SEARCH CONFIGURATION metaomix_english
          ALTER MAPPING FOR hword, hword_part, word
          WITH unaccent, english_stem;
    END IF;
END
$$;
