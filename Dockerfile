# ── 1. Dependencies ────────────────────────────────────────
FROM node:22-alpine AS deps
RUN corepack enable && corepack prepare pnpm@12.23.0 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml ./
ENV pnpm_config_strict_dep_builds=false
RUN pnpm install --frozen-lockfile

# ── 2. Build ───────────────────────────────────────────────
FROM node:22-alpine AS builder
RUN corepack enable && corepack prepare pnpm@12.23.0 --activate
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# next.config.ts copies BACKEND_URL into `env`, so Next inlines it at build time:
# it has to be known here, not at container start.
ARG BACKEND_URL=http://localhost:8080
ENV BACKEND_URL=$BACKEND_URL

RUN pnpm build

# ── 3. Runner ──────────────────────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3030
ENV HOSTNAME=0.0.0.0

# Only what the standalone server needs: server.js, the traced node_modules,
# the public assets and the static build.
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

USER node

EXPOSE 3030

CMD ["node", "server.js"]
