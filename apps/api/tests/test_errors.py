from __future__ import annotations

import pytest

from app.errors import (
    AppError,
    ConflictError,
    CryptoError,
    ExternalServiceError,
    ForbiddenError,
    IngestionError,
    NotFoundError,
    ProviderError,
    ProviderInvalidKeyError,
    ProviderUnavailableError,
    RateLimitError,
    ScopeViolationError,
    UnauthorizedError,
    ValidationError,
)


def test_app_error_default_message_when_none() -> None:
    err = AppError()
    assert err.message == AppError.public_message
    assert err.code == "internal_error"


def test_custom_code_overrides_class_attr() -> None:
    err = AppError("boom", code="custom_code")
    assert err.code == "custom_code"


def test_details_dict_populated() -> None:
    err = ExternalServiceError("oops", details={"path": "/foo"})
    assert err.details == {"path": "/foo"}


@pytest.mark.parametrize(
    ("cls", "expected_status"),
    [
        (NotFoundError, 404),
        (ValidationError, 422),
        (ConflictError, 409),
        (UnauthorizedError, 401),
        (ForbiddenError, 403),
        (RateLimitError, 429),
        (ExternalServiceError, 502),
        (IngestionError, 500),
        (ProviderError, 502),
        (ProviderUnavailableError, 502),
        (ProviderInvalidKeyError, 401),
        (CryptoError, 500),
        (ScopeViolationError, 400),
    ],
)
def test_error_status_codes(cls, expected_status) -> None:
    err = cls("msg")
    assert err.status_code == expected_status
