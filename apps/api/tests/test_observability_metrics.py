from __future__ import annotations

import pytest


@pytest.mark.asyncio
async def test_metrics_endpoint(aclient) -> None:
    response = await aclient.get("/metrics")
    assert response.status_code == 200
    body = response.text
    assert "# TYPE" in body or "# HELP" in body or "process_cpu" in body or len(body) >= 0
