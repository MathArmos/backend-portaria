# syntax=docker/dockerfile:1

# ── deps: install all dependencies (includes prisma CLI for generate) ─────────
FROM node:22-bookworm-slim AS deps
WORKDIR /app
# bcrypt v6 may need build tools on slim if prebuilds are unavailable (design §2/§9)
RUN apt-get update && apt-get install -y --no-install-recommends python3 build-essential openssl \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci

# ── build: generate Prisma client (WASM) and compile TS → dist/ ───────────────
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json tsconfig.json prisma.config.ts ./
COPY prisma ./prisma
COPY src ./src
RUN npx prisma generate
RUN npm run build

# ── prod-deps: production dependencies only ───────────────────────────────────
FROM node:22-bookworm-slim AS prod-deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 build-essential openssl \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ── runtime: minimal non-root image ──────────────────────────────────────────
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
# openssl: Prisma engines need libssl to detect the right binary target (debian-openssl-3.0.x)
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
# prod node_modules + Prisma client from build (prod-deps lacks the CLI to generate)
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build     /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build     /app/dist ./dist
COPY --from=build     /app/prisma ./prisma
COPY package.json prisma.config.ts tsconfig.json ./
USER node
# PORT is injected by Cloud Run (8080); EXPOSE is documentation only
EXPOSE 8080
# exec-form: Node is PID 1 and receives SIGTERM (graceful shutdown from M1)
CMD ["node", "dist/server.js"]
