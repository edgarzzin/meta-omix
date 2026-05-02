# syntax=docker/dockerfile:1.10

ARG NODE_VERSION=22.11.0

# ---------- base ----------
FROM node:${NODE_VERSION}-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NEXT_TELEMETRY_DISABLED=1
ENV DO_NOT_TRACK=1
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

# ---------- deps ----------
FROM base AS deps
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml turbo.json ./
COPY apps/web/package.json ./apps/web/
COPY packages/ui/package.json* ./packages/ui/
COPY packages/shared-types/package.json* ./packages/shared-types/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile || pnpm install

# ---------- builder ----------
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY . .
RUN --mount=type=cache,target=/root/.npm \
    pnpm --filter @metaomix/web build

# ---------- dev ----------
FROM base AS dev
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY apps/web ./apps/web
WORKDIR /app/apps/web
EXPOSE 3000
CMD ["pnpm", "dev"]

# ---------- runtime ----------
FROM node:${NODE_VERSION}-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN groupadd -g 1001 metaomix && useradd -m -u 1001 -g 1001 metaomix
WORKDIR /app
COPY --from=builder --chown=metaomix:metaomix /app/apps/web/.next/standalone ./
COPY --from=builder --chown=metaomix:metaomix /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=metaomix:metaomix /app/apps/web/public ./apps/web/public
USER metaomix
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=10 \
  CMD node -e "require('http').get('http://localhost:3000', (r) => { process.exit(r.statusCode < 500 ? 0 : 1) }).on('error', () => process.exit(1))" || exit 1
CMD ["node", "apps/web/server.js"]
