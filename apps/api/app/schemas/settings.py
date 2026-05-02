from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, SecretStr

from app.schemas.common import ApiModel

ProviderDomain = Literal[
    "ai.anthropic",
    "ai.openai",
    "ai.groq",
    "ai.mistral",
    "ai.gemini",
    "ai.bedrock",
    "ai.azure_openai",
    "ai.cohere",
    "ai.openai_compatible",
    "ai.voyage",
    "storage.s3",
    "storage.r2",
    "storage.b2",
    "storage.azure",
    "storage.gcs",
    "ncbi",
    "umls",
    "email.smtp",
    "email.resend",
    "email.ses",
    "tracking.sentry",
    "tracking.glitchtip",
]

TaskKind = Literal["summarize", "embed", "ner", "classify", "vision"]


class SecretCreate(ApiModel):
    domain: ProviderDomain
    label: Annotated[str, Field(min_length=1, max_length=128)]
    value: SecretStr
    extra: dict = Field(default_factory=dict)


class SecretUpdate(ApiModel):
    label: str | None = None
    value: SecretStr | None = None
    extra: dict | None = None
    is_active: bool | None = None


class SecretRead(ApiModel):
    id: UUID
    domain: ProviderDomain
    label: str
    masked_hint: str | None
    is_active: bool
    extra: dict
    created_at: datetime
    updated_at: datetime
    rotated_at: datetime | None
    last_used_at: datetime | None


class SecretTestResponse(ApiModel):
    ok: bool
    detail: str | None = None
    latency_ms: int | None = None


class ProviderTaskAssignment(ApiModel):
    task: TaskKind
    provider: str
    model: str | None = None


class ProviderSummary(ApiModel):
    domain: ProviderDomain
    name: str
    description: str
    docs_url: str | None
    configured: bool
    is_local: bool
    supported_tasks: list[TaskKind]


class ProviderSettingsRead(ApiModel):
    providers: list[ProviderSummary]
    assignments: list[ProviderTaskAssignment]
    defaults: dict[str, str]
    network_status: Literal["online", "offline", "degraded"]


class MasterPasswordStatus(ApiModel):
    source: Literal[
        "master_password",
        "os_keychain",
        "ephemeral",
        "master_password_required",
        "unknown",
    ]
    is_ready: bool
    has_master_password_set: bool
    has_keyring_available: bool
    secrets_count: int


class MasterPasswordSetup(ApiModel):
    password: Annotated[str, Field(min_length=12, max_length=256)]


class MasterPasswordRotate(ApiModel):
    old_password: Annotated[str, Field(min_length=12, max_length=256)]
    new_password: Annotated[str, Field(min_length=12, max_length=256)]


class MasterPasswordVerify(ApiModel):
    password: Annotated[str, Field(min_length=1, max_length=256)]


class MasterPasswordOperationResult(ApiModel):
    success: bool
    secrets_rewrapped: int = 0
    detail: str | None = None
