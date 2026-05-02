# syntax=docker/dockerfile:1.10

ARG PYTHON_VERSION=3.12.7

# ---------- base ----------
FROM python:${PYTHON_VERSION}-slim-bookworm AS base
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1 \
    UV_LINK_MODE=copy \
    UV_COMPILE_BYTECODE=1 \
    UV_PROJECT_ENVIRONMENT=/opt/venv \
    PATH="/opt/venv/bin:$PATH"
RUN apt-get update && apt-get install -y --no-install-recommends \
        ca-certificates curl libpq5 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:0.5.11 /uv /usr/local/bin/uv

# ---------- builder ----------
FROM base AS builder
RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential libpq-dev \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY apps/api/pyproject.toml apps/api/uv.lock* ./
# FE-GAP-031 — install bio-extra group so matplotlib + scanpy + pydeseq2 + gseapy
# are available in the runtime image. The sample-matrix endpoint can then render
# real PNGs server-side instead of the SVG fallback path.
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-install-project --no-dev --extra bio-extra \
    || uv sync --no-install-project --no-dev --extra bio-extra
COPY apps/api/ ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --extra bio-extra || uv sync --no-dev --extra bio-extra

# ---------- dev ----------
FROM base AS dev
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential libpq-dev git \
    && rm -rf /var/lib/apt/lists/*
COPY apps/api/pyproject.toml apps/api/uv.lock* ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen || uv sync
COPY apps/api/ ./
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]

# ---------- runtime ----------
FROM base AS runtime
WORKDIR /app
RUN groupadd -g 1001 metaomix && useradd -m -u 1001 -g 1001 metaomix
RUN mkdir -p /data/hf-cache /data/config /data/local-fs-storage \
    && chown -R metaomix:metaomix /data
COPY --from=builder --chown=metaomix:metaomix /opt/venv /opt/venv
COPY --from=builder --chown=metaomix:metaomix /app /app
USER metaomix
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=10 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/api/v1/health').read()" || exit 1
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
