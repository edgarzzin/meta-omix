from __future__ import annotations

from typing import Any


class AppError(Exception):
    code: str = "internal_error"
    status_code: int = 500
    public_message: str = "An internal error occurred."

    def __init__(
        self,
        message: str | None = None,
        *,
        code: str | None = None,
        details: dict[str, Any] | None = None,
        cause: Exception | None = None,
    ) -> None:
        self.message = message or self.public_message
        if code is not None:
            self.code = code
        self.details = details or {}
        self.cause = cause
        super().__init__(self.message)


class NotFoundError(AppError):
    code = "not_found"
    status_code = 404
    public_message = "Resource not found."


class ValidationError(AppError):
    code = "validation_error"
    status_code = 422
    public_message = "Invalid input."


class ConflictError(AppError):
    code = "conflict"
    status_code = 409
    public_message = "Resource conflict."


class UnauthorizedError(AppError):
    code = "unauthorized"
    status_code = 401
    public_message = "Authentication required."


class ForbiddenError(AppError):
    code = "forbidden"
    status_code = 403
    public_message = "Action not permitted."


class RateLimitError(AppError):
    code = "rate_limit_exceeded"
    status_code = 429
    public_message = "Rate limit exceeded."


class ExternalServiceError(AppError):
    code = "external_service_error"
    status_code = 502
    public_message = "Upstream service failed."


class IngestionError(AppError):
    code = "ingestion_error"
    status_code = 500
    public_message = "Failed to ingest data."


class ProviderError(AppError):
    code = "provider_error"
    status_code = 502
    public_message = "AI provider failed."


class ProviderUnavailableError(ProviderError):
    code = "provider_unavailable"
    public_message = "AI provider is unavailable."


class ProviderInvalidKeyError(ProviderError):
    code = "provider_invalid_key"
    status_code = 401
    public_message = "Invalid API key for this provider."


class CryptoError(AppError):
    code = "crypto_error"
    status_code = 500
    public_message = "Cryptographic operation failed."


class ScopeViolationError(AppError):
    code = "scope_violation"
    status_code = 400
    public_message = "Request violates the project scope policy."
