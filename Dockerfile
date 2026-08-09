# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# KakiSteps SG — all-in-one image: Fastify API + Baileys + built React SPA.
# Multi-stage: build shared packages, web, and api; run as non-root with a
# persistent /data volume (SQLite + WhatsApp auth state).
# ---------------------------------------------------------------------------

FROM node:22-slim AS build
WORKDIR /app
ENV CI=true
# pnpm via corepack, pinned to the project's packageManager.
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate

# Copy workspace manifests first for layer caching.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/domain/package.json packages/domain/package.json
COPY packages/agent-core/package.json packages/agent-core/package.json
COPY packages/whatsapp-core/package.json packages/whatsapp-core/package.json
COPY packages/test-fixtures/package.json packages/test-fixtures/package.json

RUN pnpm install --frozen-lockfile

# Copy sources and build.
COPY . .
RUN pnpm --filter @kakisteps/web build \
  && pnpm --filter @kakisteps/api build

# ---------------------------------------------------------------------------
FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV CI=true
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate

# Non-root user.
RUN groupadd -r app && useradd -r -g app app

COPY --from=build /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml /app/.npmrc ./
COPY --from=build /app/apps/api/package.json apps/api/package.json
COPY --from=build /app/packages/domain/package.json packages/domain/package.json
COPY --from=build /app/packages/agent-core/package.json packages/agent-core/package.json
COPY --from=build /app/packages/whatsapp-core/package.json packages/whatsapp-core/package.json
COPY --from=build /app/packages/test-fixtures/package.json packages/test-fixtures/package.json

# Production deps only.
RUN pnpm install --frozen-lockfile --prod

# Built artifacts: API bundle + built SPA (served by Fastify from /public).
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/web/dist apps/web/dist
COPY --from=build /app/packages packages

# Persistent data volume (SQLite + WhatsApp auth state). Private perms.
ENV DATA_DIR=/data
RUN mkdir -p /data && chown -R app:app /data /app
VOLUME ["/data"]

USER app
ENV PORT=3000
ENV HOST=0.0.0.0
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Serve the built SPA from the API via PUBLIC_DIR.
ENV PUBLIC_DIR=/app/apps/web/dist

# Graceful SIGTERM handled in server.ts (ends Baileys sockets without unlinking).
CMD ["node", "apps/api/dist/server.js"]
