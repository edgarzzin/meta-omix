from __future__ import annotations

from typing import TYPE_CHECKING

import httpx
import pytest

from app.ai.providers.azure_openai import AzureOpenAIProvider
from app.ai.providers.base import (
    ChatMessage,
    ChatRequest,
    EmbeddingRequest,
)
from app.ai.providers.cohere import CohereProvider
from app.ai.providers.gemini import GeminiProvider
from app.ai.providers.mistral import MistralProvider
from app.errors import (
    ProviderError,
    ProviderInvalidKeyError,
    ProviderUnavailableError,
)

if TYPE_CHECKING:
    import respx


@pytest.mark.asyncio
async def test_mistral_chat_parses_response(respx_mock: respx.MockRouter) -> None:
    respx_mock.post("https://api.mistral.ai/v1/chat/completions").mock(
        return_value=httpx.Response(
            200,
            json={
                "id": "x",
                "model": "mistral-large-latest",
                "choices": [
                    {
                        "index": 0,
                        "message": {"role": "assistant", "content": "Hi there."},
                        "finish_reason": "stop",
                    }
                ],
                "usage": {"prompt_tokens": 12, "completion_tokens": 4},
            },
        )
    )
    p = MistralProvider("test-key")
    try:
        out = await p.chat(
            ChatRequest(messages=[ChatMessage(role="user", content="hi")], max_tokens=10)
        )
        assert out.content == "Hi there."
        assert out.provider == "mistral"
        assert out.prompt_tokens == 12
    finally:
        await p.close()


@pytest.mark.asyncio
async def test_mistral_invalid_key(respx_mock: respx.MockRouter) -> None:
    respx_mock.post("https://api.mistral.ai/v1/chat/completions").mock(
        return_value=httpx.Response(401)
    )
    p = MistralProvider("bad")
    try:
        with pytest.raises(ProviderInvalidKeyError):
            await p.chat(
                ChatRequest(messages=[ChatMessage(role="user", content="x")], max_tokens=10)
            )
    finally:
        await p.close()


@pytest.mark.asyncio
async def test_mistral_embed(respx_mock: respx.MockRouter) -> None:
    respx_mock.post("https://api.mistral.ai/v1/embeddings").mock(
        return_value=httpx.Response(
            200,
            json={
                "data": [
                    {"embedding": [0.1, 0.2, 0.3]},
                    {"embedding": [0.4, 0.5, 0.6]},
                ],
                "model": "mistral-embed",
            },
        )
    )
    p = MistralProvider("k")
    try:
        emb = await p.embed(EmbeddingRequest(inputs=["a", "b"]))
        assert emb.dimension == 3
        assert len(emb.embeddings) == 2
    finally:
        await p.close()


@pytest.mark.asyncio
async def test_gemini_chat(respx_mock: respx.MockRouter) -> None:
    respx_mock.post(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
    ).mock(
        return_value=httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {"parts": [{"text": "hello"}]},
                        "finishReason": "STOP",
                    }
                ],
                "usageMetadata": {
                    "promptTokenCount": 3,
                    "candidatesTokenCount": 1,
                },
            },
        )
    )
    p = GeminiProvider("k")
    try:
        out = await p.chat(
            ChatRequest(messages=[ChatMessage(role="user", content="x")], max_tokens=10)
        )
        assert out.content == "hello"
        assert out.provider == "gemini"
        assert out.completion_tokens == 1
    finally:
        await p.close()


@pytest.mark.asyncio
async def test_gemini_embed(respx_mock: respx.MockRouter) -> None:
    respx_mock.post(
        "https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent"
    ).mock(
        return_value=httpx.Response(
            200,
            json={"embedding": {"values": [0.1, 0.2, 0.3, 0.4]}},
        )
    )
    p = GeminiProvider("k")
    try:
        emb = await p.embed(EmbeddingRequest(inputs=["a"]))
        assert emb.dimension == 4
    finally:
        await p.close()


@pytest.mark.asyncio
async def test_azure_openai_requires_endpoint() -> None:
    with pytest.raises(ProviderError):
        AzureOpenAIProvider("k", endpoint="", deployment_name="d")
    with pytest.raises(ProviderError):
        AzureOpenAIProvider("k", endpoint="https://x.openai.azure.com", deployment_name="")


@pytest.mark.asyncio
async def test_azure_openai_chat(respx_mock: respx.MockRouter) -> None:
    endpoint = "https://my-resource.openai.azure.com"
    respx_mock.post(
        f"{endpoint}/openai/deployments/gpt4o/chat/completions"
    ).mock(
        return_value=httpx.Response(
            200,
            json={
                "model": "gpt-4o",
                "choices": [
                    {
                        "index": 0,
                        "message": {"role": "assistant", "content": "azure-hi"},
                        "finish_reason": "stop",
                    }
                ],
                "usage": {"prompt_tokens": 1, "completion_tokens": 1},
            },
        )
    )
    p = AzureOpenAIProvider(
        "k", endpoint=endpoint, deployment_name="gpt4o"
    )
    try:
        out = await p.chat(
            ChatRequest(messages=[ChatMessage(role="user", content="hi")], max_tokens=4)
        )
        assert out.content == "azure-hi"
        assert out.provider == "azure_openai"
    finally:
        await p.close()


@pytest.mark.asyncio
async def test_azure_openai_embed_requires_deployment() -> None:
    p = AzureOpenAIProvider(
        "k",
        endpoint="https://x.openai.azure.com",
        deployment_name="chat",
    )
    try:
        with pytest.raises(ProviderError):
            await p.embed(EmbeddingRequest(inputs=["a"]))
    finally:
        await p.close()


@pytest.mark.asyncio
async def test_cohere_chat(respx_mock: respx.MockRouter) -> None:
    respx_mock.post("https://api.cohere.com/v2/chat").mock(
        return_value=httpx.Response(
            200,
            json={
                "id": "x",
                "message": {
                    "content": [{"type": "text", "text": "ok"}],
                },
                "finish_reason": "COMPLETE",
                "usage": {"tokens": {"input_tokens": 5, "output_tokens": 1}},
            },
        )
    )
    p = CohereProvider("k")
    try:
        out = await p.chat(
            ChatRequest(messages=[ChatMessage(role="user", content="x")], max_tokens=10)
        )
        assert out.content == "ok"
        assert out.provider == "cohere"
        assert out.completion_tokens == 1
    finally:
        await p.close()


@pytest.mark.asyncio
async def test_cohere_embed(respx_mock: respx.MockRouter) -> None:
    respx_mock.post("https://api.cohere.com/v2/embed").mock(
        return_value=httpx.Response(
            200,
            json={
                "embeddings": {"float": [[0.1, 0.2], [0.3, 0.4]]},
                "model": "embed-multilingual-v3.0",
            },
        )
    )
    p = CohereProvider("k")
    try:
        emb = await p.embed(EmbeddingRequest(inputs=["a", "b"]))
        assert emb.dimension == 2
        assert len(emb.embeddings) == 2
    finally:
        await p.close()


@pytest.mark.asyncio
async def test_cohere_rerank(respx_mock: respx.MockRouter) -> None:
    respx_mock.post("https://api.cohere.com/v2/rerank").mock(
        return_value=httpx.Response(
            200,
            json={
                "results": [
                    {"index": 1, "relevance_score": 0.8},
                    {"index": 0, "relevance_score": 0.2},
                ]
            },
        )
    )
    p = CohereProvider("k")
    try:
        ranked = await p.rerank(query="x", documents=["a", "b"])
        assert ranked == [(1, 0.8), (0, 0.2)]
    finally:
        await p.close()


@pytest.mark.asyncio
async def test_mistral_handles_429(respx_mock: respx.MockRouter) -> None:
    respx_mock.post("https://api.mistral.ai/v1/chat/completions").mock(
        return_value=httpx.Response(429)
    )
    p = MistralProvider("k")
    try:
        with pytest.raises(ProviderUnavailableError):
            await p.chat(
                ChatRequest(messages=[ChatMessage(role="user", content="x")], max_tokens=10)
            )
    finally:
        await p.close()
