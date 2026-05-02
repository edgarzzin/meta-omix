from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, PostgresDsn, RedisDsn, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

Environment = Literal["development", "staging", "production", "test"]
LogLevel = Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"]
StorageBackend = Literal["minio", "local_fs", "s3", "r2", "b2", "azure", "gcs"]
EmbeddingsBackend = Literal["local", "ollama", "openai", "voyage", "cohere", "mistral"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "metaomix"
    env: Environment = "development"
    log_level: LogLevel = "INFO"
    secret_key: str = Field(
        default="change-me-in-production-32chars-min!",
        min_length=32,
    )

    api_host: str = "0.0.0.0"
    api_port: int = 8000
    api_base_url: str = "http://localhost:8000"
    api_cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    database_url: PostgresDsn = Field(
        default="postgresql+asyncpg://metaomix:metaomix-local@postgres:5432/metaomix",
    )
    alembic_database_url: str = (
        "postgresql+psycopg://metaomix:metaomix-local@postgres:5432/metaomix"
    )
    db_pool_size: int = 10
    db_max_overflow: int = 20
    db_pool_recycle_seconds: int = 1800
    db_echo: bool = False

    redis_url: RedisDsn = Field(default="redis://redis:6379/0")
    celery_broker_url: str = "redis://redis:6379/1"
    celery_result_backend: str = "redis://redis:6379/2"

    flower_url: str = "http://flower:5555"
    flower_external_url: str = "http://localhost:5556"

    storage_backend: StorageBackend = "minio"
    minio_endpoint: str = "minio:9000"
    minio_access_key: str = "metaomix"
    minio_secret_key: str = "metaomix-local"
    minio_bucket: str = "metaomix"
    minio_use_ssl: bool = False

    ollama_base_url: str = "http://ollama:11434"
    ollama_default_model: str = "qwen2.5:7b"
    ollama_default_embed_model: str = "nomic-embed-text"
    ollama_request_timeout_seconds: int = 300

    embeddings_backend: EmbeddingsBackend = "local"
    embeddings_model: str = "pritamdeka/S-PubMedBert-MS-MARCO"
    embeddings_device: Literal["cpu", "cuda", "mps"] = "cpu"
    embeddings_batch_size: int = 32
    embeddings_dimension: int = 768

    hf_home: Path = Path("/data/hf-cache")

    ncbi_email: str | None = None
    ncbi_api_key: str | None = None
    ncbi_tool_name: str = "metaomix"
    ncbi_default_rate_limit: float = 3.0
    ncbi_authed_rate_limit: float = 10.0

    icite_base_url: str = "https://icite.od.nih.gov/api"
    europepmc_base_url: str = "https://www.ebi.ac.uk/europepmc/webservices/rest"
    zenodo_base_url: str = "https://zenodo.org/api"

    cache_ttl_metadata_hours: int = 24
    cache_ttl_citations_days: int = 7
    cache_ttl_ontologies_days: int = 30

    enable_telemetry: bool = True
    sentry_dsn: str | None = None
    otel_exporter_otlp_endpoint: str | None = "http://otel-collector:4318/v1/traces"
    otel_service_name: str = "metaomix-api"

    enable_auth: bool = False
    enable_multi_user: bool = False
    enable_registration: bool = False

    api_keys: str | None = None

    rate_limit_per_minute: int = 120
    rate_limit_ingest_per_minute: int = 5

    reports_retention_days: int = 0

    master_password: str | None = None

    @field_validator("api_cors_origins")
    @classmethod
    def split_cors(cls, v: str) -> str:
        return v

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.api_cors_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.env == "production"

    @property
    def is_dev(self) -> bool:
        return self.env in ("development", "test")


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
