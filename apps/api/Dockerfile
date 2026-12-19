# ─── Stage 1: Install dependencies ───────────────────────────────────────────
FROM node:22-bookworm-slim AS deps

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /repo

COPY package.json package-lock.json ./
COPY packages/cache/package.json      ./packages/cache/package.json
COPY packages/db/package.json         ./packages/db/package.json
COPY packages/types/package.json      ./packages/types/package.json
COPY packages/validation/package.json ./packages/validation/package.json
COPY apps/api/package.json            ./apps/api/package.json

RUN npm ci --include=optional && mkdir -p apps/api/node_modules

# ─── Stage 2: Generate Prisma client + compile TypeScript ─────────────────────
FROM node:22-bookworm-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /repo

COPY --from=deps /repo/node_modules           ./node_modules

COPY . .

# Dummy DB_URL so prisma generate succeeds at build-time without leaking secrets
ENV DB_URL="mysql://build-dummy:build-dummy@localhost:3306/build-dummy"
ENV DATABASE_URL="mysql://build-dummy:build-dummy@localhost:3306/build-dummy"

# Generate Prisma Client for the target runtime arch (linux/arm64 on OCI A1)
RUN npx prisma generate --schema=packages/db/prisma/schema.prisma

# Build shared cache package first
RUN npm run build --workspace=@turf/cache

# Compile API after cache package is available
RUN npm run build --workspace=@turf/api

# ─── Stage 3: Production runner ───────────────────────────────────────────────
FROM node:22-bookworm-slim AS runner

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /repo

ENV NODE_ENV=production

# Copy node_modules (including Prisma client), workspace packages, and compiled API dist
COPY --from=builder /repo/node_modules          ./node_modules
COPY --from=builder /repo/packages              ./packages
COPY --from=builder /repo/apps/api/dist         ./apps/api/dist
COPY --from=builder /repo/apps/api/package.json ./apps/api/package.json

WORKDIR /repo/apps/api

EXPOSE 5000

CMD ["node", "dist/server.js"]
