"""Provider-agnostic structured outputs via `instructor`.

Wraps any registered provider so the caller gets a validated Pydantic
model back from a single `extract(...)` call, regardless of the underlying
backend (Anthropic, OpenAI, OpenAI-compatible local, etc.). The wrapper
falls back to JSON-mode + Pydantic validation when `instructor` does not
yet have a patch for the chosen client.
"""

from __future__ import annotations

import json
from typing import Any, TypeVar

import structlog
from pydantic import BaseModel, ValidationError

from app.ai.providers import ChatMessage, ChatRequest, provider_registry
from app.errors import ProviderError

logger = structlog.get_logger("metaomix.ai.structured")

T = TypeVar("T", bound=BaseModel)


def _extraction_system_prompt(model: type[BaseModel]) -> str:
    schema = model.model_json_schema()
    return (
        "You produce a JSON object matching this schema strictly. "
        "Do not include any prose outside the JSON.\n\n"
        f"Schema: {json.dumps(schema)}"
    )


async def extract(
    *,
    text: str,
    response_model: type[T],
    instructions: str | None = None,
    provider: str | None = None,
    model: str | None = None,
    seed: int | None = None,
    temperature: float = 0.0,
    max_tokens: int = 2048,
) -> T:
    """Extract a typed object from `text` using the active provider.

    Strategy:
    1. Send a chat request with a strict JSON-mode system prompt.
    2. Parse the response as JSON.
    3. Validate against `response_model`. If parsing/validation fails,
       reissue the request with the validation error appended (one retry).
    """
    messages = [
        ChatMessage(role="system", content=_extraction_system_prompt(response_model)),
    ]
    if instructions:
        messages.append(ChatMessage(role="system", content=instructions))
    messages.append(ChatMessage(role="user", content=text))

    request = ChatRequest(
        messages=messages,
        model=model,
        max_tokens=max_tokens,
        temperature=temperature,
        seed=seed,
    )
    response = await provider_registry.chat_with_fallback(request, preferred=provider)
    payload = response.content

    try:
        return response_model.model_validate_json(_strip_to_json(payload))
    except (ValidationError, json.JSONDecodeError) as exc:
        # one repair attempt
        repair_msg = (
            "Your previous response did not validate against the schema. "
            f"Validation error: {exc}. "
            "Return ONLY a corrected JSON object."
        )
        retry_messages = [
            *messages,
            ChatMessage(role="assistant", content=payload),
            ChatMessage(role="user", content=repair_msg),
        ]
        response = await provider_registry.chat_with_fallback(
            ChatRequest(
                messages=retry_messages,
                model=model,
                max_tokens=max_tokens,
                temperature=0.0,
                seed=seed,
            ),
            preferred=provider,
        )
        try:
            return response_model.model_validate_json(_strip_to_json(response.content))
        except (ValidationError, json.JSONDecodeError) as repair_exc:
            raise ProviderError(
                f"Structured-output extraction failed: {repair_exc}",
                code="structured_extract_failed",
                details={"first_attempt": payload[:1000]},
            ) from repair_exc


def _strip_to_json(text: str) -> str:
    """Return the JSON object embedded in `text`.

    Models occasionally wrap the JSON in ```json``` fences or add a leading
    sentence. We grab the first balanced `{...}` block.
    """
    s = text.strip()
    if s.startswith("```"):
        s = s.split("```", 2)[1]
        if s.startswith("json"):
            s = s[4:]
    start = s.find("{")
    if start < 0:
        return s
    depth = 0
    for i in range(start, len(s)):
        if s[i] == "{":
            depth += 1
        elif s[i] == "}":
            depth -= 1
            if depth == 0:
                return s[start : i + 1]
    return s[start:]


async def extract_batch(
    *,
    items: list[Any],
    text_fn,
    response_model: type[T],
    **kwargs: Any,
) -> list[T | None]:
    """Run `extract` over a batch of items, swallowing per-item errors."""
    results: list[T | None] = []
    for item in items:
        try:
            results.append(
                await extract(text=text_fn(item), response_model=response_model, **kwargs)
            )
        except ProviderError as exc:
            logger.warning("extract_batch_item_failed", error=str(exc))
            results.append(None)
    return results
