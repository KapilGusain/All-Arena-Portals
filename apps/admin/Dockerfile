# ─── Stage 1: Install dependencies ───────────────────────────────────────────
FROM node:22-bookworm-slim AS deps

WORKDIR /repo

COPY package.json package-lock.json ./
COPY packages/cache/package.json      ./packages/cache/package.json
COPY packages/db/package.json         ./packages/db/package.json
COPY packages/types/package.json      ./packages/types/package.json
COPY packages/validation/package.json ./packages/validation/package.json
COPY apps/admin/package.json          ./apps/admin/package.json

RUN npm ci --include=optional && mkdir -p apps/admin/node_modules

# ─── Stage 2: Build ───────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS builder

WORKDIR /repo

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY --from=deps /repo/node_modules             ./node_modules
COPY --from=deps /repo/apps/admin/node_modules  ./apps/admin/node_modules

COPY . .

# Dummy DB_URL so prisma generate succeeds at build-time without leaking secrets
ENV DB_URL="mysql://build-dummy:build-dummy@localhost:3306/build-dummy"
ENV DATABASE_URL="mysql://build-dummy:build-dummy@localhost:3306/build-dummy"

RUN npm run build --workspace=@turf/admin

# ─── Stage 3: Production runner ───────────────────────────────────────────────
FROM node:22-bookworm-slim AS runner

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*


ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3002

COPY --from=builder /repo/apps/admin/.next/standalone   ./
COPY --from=builder /repo/apps/admin/.next/static        ./apps/admin/.next/static
COPY --from=builder /repo/apps/admin/public              ./apps/admin/public

COPY --from=builder /repo/node_modules/.prisma   ./node_modules/.prisma
COPY --from=builder /repo/node_modules/@prisma   ./node_modules/@prisma

EXPOSE 3002

CMD ["node", "apps/admin/server.js"]
