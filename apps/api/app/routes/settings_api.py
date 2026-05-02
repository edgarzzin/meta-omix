from __future__ import annotations

import contextlib
from typing import TYPE_CHECKING
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select

from app.ai.providers import provider_registry
from app.db.session import get_session
from app.errors import CryptoError
from app.models.user_secret import UserSecret
from app.schemas.common import ApiModel
from app.schemas.settings import (
    MasterPasswordOperationResult,
    MasterPasswordRotate,
    MasterPasswordSetup,
    MasterPasswordStatus,
    MasterPasswordVerify,
    ProviderSettingsRead,
    ProviderSummary,
    ProviderTaskAssignment,
    SecretCreate,
    SecretRead,
    SecretTestResponse,
    SecretUpdate,
)
from app.settings_store.master_key import MasterKeyManager
from app.settings_store.service import SettingsStore

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/settings", tags=["settings"])


PROVIDER_CATALOG: dict[str, dict] = {
    "ai.anthropic": {
        "name": "Anthropic Claude",
        "description": "Cloud LLM provider — used for summarization and report generation.",
        "docs_url": "https://console.anthropic.com",
        "is_local": False,
        "supported_tasks": ["summarize", "classify"],
    },
    "ai.openai": {
        "name": "OpenAI",
        "description": "Cloud LLM and embeddings provider.",
        "docs_url": "https://platform.openai.com",
        "is_local": False,
        "supported_tasks": ["summarize", "embed", "classify"],
    },
    "ai.groq": {
        "name": "Groq",
        "description": "Ultra-fast inference for open models.",
        "docs_url": "https://console.groq.com",
        "is_local": False,
        "supported_tasks": ["summarize"],
    },
    "ai.mistral": {
        "name": "Mistral",
        "description": "European LLM and embeddings provider.",
        "docs_url": "https://console.mistral.ai",
        "is_local": False,
        "supported_tasks": ["summarize", "embed"],
    },
    "ai.gemini": {
        "name": "Google Gemini",
        "description": "Google's hosted multimodal models.",
        "docs_url": "https://ai.google.dev",
        "is_local": False,
        "supported_tasks": ["summarize", "embed", "vision"],
    },
    "ai.bedrock": {
        "name": "AWS Bedrock",
        "description": "Cloud LLMs via AWS.",
        "docs_url": "https://aws.amazon.com/bedrock",
        "is_local": False,
        "supported_tasks": ["summarize"],
    },
    "ai.azure_openai": {
        "name": "Azure OpenAI",
        "description": "OpenAI models hosted on Azure.",
        "docs_url": "https://azure.microsoft.com/products/ai-services/openai-service",
        "is_local": False,
        "supported_tasks": ["summarize", "embed"],
    },
    "ai.cohere": {
        "name": "Cohere",
        "description": "Re-ranking and embeddings provider.",
        "docs_url": "https://dashboard.cohere.com",
        "is_local": False,
        "supported_tasks": ["embed", "classify"],
    },
    "ai.openai_compatible": {
        "name": "OpenAI-compatible endpoint (custom)",
        "description": "Any OpenAI-compatible API: vLLM, LM Studio, local servers, etc.",
        "docs_url": None,
        "is_local": False,
        "supported_tasks": ["summarize", "embed"],
    },
    "ncbi": {
        "name": "NCBI Entrez",
        "description": "Optional API key — increases rate limit from 3 to 10 req/s.",
        "docs_url": "https://www.ncbi.nlm.nih.gov/account/settings/",
        "is_local": False,
        "supported_tasks": [],
    },
    "storage.s3": {
        "name": "AWS S3",
        "description": "Object storage backend.",
        "docs_url": "https://aws.amazon.com/s3",
        "is_local": False,
        "supported_tasks": [],
    },
    "storage.r2": {
        "name": "Cloudflare R2",
        "description": "S3-compatible object storage with no egress fees.",
        "docs_url": "https://developers.cloudflare.com/r2",
        "is_local": False,
        "supported_tasks": [],
    },
}

LOCAL_PROVIDERS: list[ProviderSummary] = [
    ProviderSummary(
        domain="ai.anthropic",
        name="Ollama (local LLM)",
        description="Default local LLM provider. Runs models on your machine.",
        docs_url="https://ollama.com",
        configured=True,
        is_local=True,
        supported_tasks=["summarize", "classify"],
    ),
]


@router.get("/providers", response_model=ProviderSettingsRead)
async def list_providers(session: AsyncSession = Depends(get_session)) -> ProviderSettingsRead:
    secrets = (await session.execute(select(UserSecret))).scalars().all()
    configured_domains = {s.domain for s in secrets if s.is_active}

    providers: list[ProviderSummary] = [
        ProviderSummary(
            domain="ai.anthropic",
            name="Ollama (local LLM)",
            description="Default. Runs models on your machine via http://ollama:11434.",
            docs_url="https://ollama.com",
            configured=True,
            is_local=True,
            supported_tasks=["summarize", "classify"],
        ),
        ProviderSummary(
            domain="ai.openai",
            name="Local embeddings (sentence-transformers)",
            description="In-process biomedical embeddings (PubMedBERT).",
            docs_url=None,
            configured=True,
            is_local=True,
            supported_tasks=["embed"],
        ),
    ]
    for domain, meta in PROVIDER_CATALOG.items():
        providers.append(
            ProviderSummary(
                domain=domain,
                name=meta["name"],
                description=meta["description"],
                docs_url=meta["docs_url"],
                configured=domain in configured_domains,
                is_local=meta["is_local"],
                supported_tasks=meta["supported_tasks"],
            )
        )
    return ProviderSettingsRead(
        providers=providers,
        assignments=[
            ProviderTaskAssignment(task="summarize", provider="ollama"),
            ProviderTaskAssignment(task="embed", provider="local"),
        ],
        defaults={"summarize": "ollama", "embed": "local"},
        network_status="online",
    )


@router.post("/providers", response_model=SecretRead, status_code=status.HTTP_201_CREATED)
async def create_secret(
    payload: SecretCreate,
    session: AsyncSession = Depends(get_session),
) -> SecretRead:
    store = SettingsStore(session)
    record = await store.add_secret(
        domain=payload.domain,
        label=payload.label,
        value=payload.value.get_secret_value(),
        extra=payload.extra,
    )
    await session.commit()
    if payload.domain.startswith("ai."):
        with contextlib.suppress(Exception):
            await provider_registry.register_byok_provider(
                domain=payload.domain,
                api_key=payload.value.get_secret_value(),
                extra=payload.extra,
            )
    return SecretRead.model_validate(record)


@router.patch("/providers/{secret_id}", response_model=SecretRead)
async def update_secret(
    secret_id: UUID,
    payload: SecretUpdate,
    session: AsyncSession = Depends(get_session),
) -> SecretRead:
    store = SettingsStore(session)
    record = await store.update_secret(
        secret_id,
        label=payload.label,
        value=payload.value.get_secret_value() if payload.value else None,
        extra=payload.extra,
        is_active=payload.is_active,
    )
    await session.commit()
    return SecretRead.model_validate(record)


@router.delete("/providers/{secret_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_secret(
    secret_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> None:
    store = SettingsStore(session)
    await store.delete_secret(secret_id)
    await session.commit()


@router.post("/providers/{secret_id}/test", response_model=SecretTestResponse)
async def test_secret(
    secret_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> SecretTestResponse:
    import time

    from app.settings_store.audit import record_secret_event

    store = SettingsStore(session)
    record = await store.repo.get(secret_id)
    api_key = await store.reveal(domain=record.domain, label=record.label)
    if api_key is None:
        return SecretTestResponse(ok=False, detail="Secret could not be decrypted.")
    try:
        provider = await provider_registry.register_byok_provider(
            domain=record.domain, api_key=api_key, extra=record.extra
        )
        start = time.perf_counter()
        h = await provider.health_check()
        latency_ms = int((time.perf_counter() - start) * 1000)
        await record_secret_event(
            session,
            action="tested",
            domain=record.domain,
            secret_id=str(record.id),
            success=h.healthy,
            payload={"latency_ms": latency_ms},
        )
        await session.commit()
        return SecretTestResponse(ok=h.healthy, detail=h.detail, latency_ms=latency_ms)
    except Exception as exc:
        await record_secret_event(
            session,
            action="tested",
            domain=record.domain,
            secret_id=str(record.id),
            success=False,
            message=str(exc),
        )
        await session.commit()
        return SecretTestResponse(ok=False, detail=str(exc))


class AuditEntryRead(ApiModel):
    id: UUID
    event: str
    actor: str | None
    target_type: str | None
    target_id: str | None
    payload: dict
    success: bool
    message: str | None
    created_at: str


@router.get("/audit", response_model=list[AuditEntryRead])
async def audit_log(
    limit: int = 200,
    event_prefix: str | None = None,
    session: AsyncSession = Depends(get_session),
) -> list[AuditEntryRead]:
    from app.models.audit import AuditLog as AuditLogModel

    capped = max(1, min(limit, 1000))
    stmt = select(AuditLogModel).order_by(AuditLogModel.created_at.desc()).limit(capped)
    if event_prefix:
        stmt = stmt.where(AuditLogModel.event.like(f"{event_prefix}%"))
    rows = list((await session.execute(stmt)).scalars().all())
    return [
        AuditEntryRead(
            id=r.id,
            event=r.event,
            actor=r.actor,
            target_type=r.target_type,
            target_id=r.target_id,
            payload=r.payload or {},
            success=r.success,
            message=r.message,
            created_at=r.created_at.isoformat() if r.created_at else "",
        )
        for r in rows
    ]


class ProviderAssignmentSet(ApiModel):
    task: str
    provider: str
    model: str | None = None


@router.put("/providers/assignments", response_model=list[ProviderTaskAssignment])
async def set_provider_assignments(
    payload: list[ProviderAssignmentSet],
    session: AsyncSession = Depends(get_session),
) -> list[ProviderTaskAssignment]:
    """Persist per-task provider+model picks (BE-BYOK-015).

    Stored under the synthetic domain `app.assignments` as JSON in `extra`.
    The shape is:
      `{ summarize: {provider, model}, embed: {...}, report: {...} }`
    """
    store = SettingsStore(session)
    existing = await store.repo.get_active_for_domain("app.assignments")
    new_extra: dict[str, dict[str, str | None]] = (
        existing.extra if existing else {}
    ) or {}
    if not isinstance(new_extra, dict):
        new_extra = {}
    for item in payload:
        new_extra[item.task] = {"provider": item.provider, "model": item.model}
    if existing is None:
        await store.add_secret(
            domain="app.assignments",
            label="default",
            value="config",  # nosec — sentinel; real config in `extra`
            extra=new_extra,
        )
    else:
        await store.update_secret(existing.id, extra=new_extra)
    await session.commit()
    return [
        ProviderTaskAssignment(task=k, provider=v.get("provider", "ollama"))
        for k, v in new_extra.items()
    ]


@router.get("/export.json")
async def export_settings(
    session: AsyncSession = Depends(get_session),
) -> dict:
    """BE-BYOK-014 — Export non-secret config so the user can move setups."""
    secrets = (await session.execute(select(UserSecret))).scalars().all()
    payload = {
        "version": 1,
        "exported_at": _iso_now(),
        "providers": [
            {
                "domain": s.domain,
                "label": s.label,
                "is_active": s.is_active,
                "extra": s.extra,
            }
            for s in secrets
            if s.domain != "app.assignments"
        ],
        "assignments": next(
            (s.extra for s in secrets if s.domain == "app.assignments"),
            {},
        ),
    }
    from app.settings_store.audit import record_secret_event

    await record_secret_event(
        session,
        action="exported",
        domain="app",
        success=True,
        payload={"count": len(payload["providers"])},
    )
    await session.commit()
    return payload


class SettingsImport(ApiModel):
    version: int = 1
    providers: list[dict] = []
    assignments: dict = {}


@router.post("/import", status_code=status.HTTP_201_CREATED)
async def import_settings(
    payload: SettingsImport,
    session: AsyncSession = Depends(get_session),
) -> dict:
    """BE-BYOK-014 — Import config (no secrets). Creates placeholder
    `UserSecret` rows with `is_active=False` so the user knows they still
    need to paste the actual API keys."""
    if payload.version != 1:
        raise HTTPException(status_code=400, detail="Unsupported export version.")

    store = SettingsStore(session)
    created = 0
    for p in payload.providers:
        domain = p.get("domain")
        label = p.get("label", "imported")
        if not domain:
            continue
        existing = next(
            (
                s
                for s in await store.repo.list_by_domain(domain)
                if s.label == label
            ),
            None,
        )
        if existing is not None:
            continue
        await store.add_secret(
            domain=domain,
            label=label,
            value="<placeholder — paste real key>",  # nosec
            extra=p.get("extra") or {},
        )
        # Mark inactive so it never gets used.
        record = next(
            s for s in await store.repo.list_by_domain(domain) if s.label == label
        )
        await store.update_secret(record.id, is_active=False)
        created += 1
    if payload.assignments:
        existing_assign = await store.repo.get_active_for_domain("app.assignments")
        if existing_assign is None:
            await store.add_secret(
                domain="app.assignments",
                label="default",
                value="config",  # nosec
                extra=payload.assignments,
            )
        else:
            await store.update_secret(existing_assign.id, extra=payload.assignments)
    from app.settings_store.audit import record_secret_event

    await record_secret_event(
        session,
        action="imported",
        domain="app",
        payload={"created_placeholders": created},
    )
    await session.commit()
    return {"created_placeholders": created}


def _iso_now() -> str:
    from datetime import UTC, datetime

    return datetime.now(UTC).isoformat()


@router.get("/master-password", response_model=MasterPasswordStatus)
async def master_password_status(
    session: AsyncSession = Depends(get_session),
) -> MasterPasswordStatus:
    mgr = MasterKeyManager.get_instance()
    secrets_count = (
        await session.execute(select(func.count()).select_from(UserSecret))
    ).scalar_one()
    return MasterPasswordStatus(
        source=mgr.source
        if mgr.is_ready()
        else "master_password_required"
        if mgr.has_master_password_set()
        else mgr.source,
        is_ready=mgr.is_ready(),
        has_master_password_set=mgr.has_master_password_set(),
        has_keyring_available=mgr.has_keyring(),
        secrets_count=int(secrets_count),
    )


@router.post(
    "/master-password",
    response_model=MasterPasswordOperationResult,
    status_code=status.HTTP_201_CREATED,
)
async def master_password_setup(
    payload: MasterPasswordSetup,
) -> MasterPasswordOperationResult:
    mgr = MasterKeyManager.get_instance()
    try:
        await mgr.set_master_password(payload.password)
    except CryptoError as exc:
        raise HTTPException(status_code=409, detail=exc.message) from exc
    return MasterPasswordOperationResult(success=True, secrets_rewrapped=0)


@router.post(
    "/master-password/rotate",
    response_model=MasterPasswordOperationResult,
)
async def master_password_rotate(
    payload: MasterPasswordRotate,
    session: AsyncSession = Depends(get_session),
) -> MasterPasswordOperationResult:
    if payload.old_password == payload.new_password:
        raise HTTPException(status_code=400, detail="New password must differ from old password.")
    store = SettingsStore(session)
    rewrapped = 0

    async def rewrap(*, old_key: bytes, new_key: bytes) -> None:
        nonlocal rewrapped
        rewrapped = await store.rewrap_all(old_key=old_key, new_key=new_key)

    mgr = MasterKeyManager.get_instance()
    try:
        await mgr.rotate_master_password(
            old_password=payload.old_password,
            new_password=payload.new_password,
            rewrap_secrets=rewrap,
        )
    except CryptoError as exc:
        raise HTTPException(status_code=400, detail=exc.message) from exc
    await session.commit()
    return MasterPasswordOperationResult(success=True, secrets_rewrapped=rewrapped)


@router.post(
    "/master-password/verify",
    response_model=MasterPasswordOperationResult,
)
async def master_password_verify(
    payload: MasterPasswordVerify,
    session: AsyncSession = Depends(get_session),
) -> MasterPasswordOperationResult:
    """Verify a candidate master password and unlock the in-memory key.

    Two layers of verification, in order:
      1. The on-disk verifier blob (encrypted under the master key when the
         password was first set). Always present after `set_master_password`.
      2. Any stored UserSecret — its AES-GCM tag is itself a verifier.

    Either path proves the password is correct. If neither verifier exists
    (legacy install, no secrets) the password is accepted as the new key
    and a verifier blob is written so subsequent attempts can be checked.
    """
    from app.settings_store.crypto import CipherEnvelope, decrypt
    from app.settings_store.master_key import (
        MasterKeyManager,
        _salt_path,
        _write_verifier,
        verify_password,
    )

    mgr = MasterKeyManager.get_instance()
    if not mgr.has_master_password_set():
        return MasterPasswordOperationResult(
            success=False, detail="No master password configured."
        )
    salt = _salt_path().read_bytes()
    candidate_key = MasterKeyManager._derive_from_password(payload.password, salt)

    if not verify_password(candidate_key):
        return MasterPasswordOperationResult(
            success=False, detail="Incorrect master password."
        )

    secret = (await session.execute(select(UserSecret).limit(1))).scalars().first()
    if secret is not None:
        try:
            decrypt(
                key=candidate_key,
                envelope=CipherEnvelope(
                    ciphertext=secret.ciphertext,
                    nonce=secret.nonce,
                    aad=secret.aad,
                ),
            )
        except CryptoError:
            return MasterPasswordOperationResult(
                success=False, detail="Incorrect master password."
            )

    _write_verifier(candidate_key)
    await mgr.adopt_key(candidate_key)
    return MasterPasswordOperationResult(success=True)
