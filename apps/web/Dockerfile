# Install dependencies 
FROM node:22-bookworm-slim AS deps

WORKDIR /repo

# Copy workspace manifests only (no source yet) for better layer caching
COPY package.json package-lock.json ./
COPY packages/cache/package.json      ./packages/cache/package.json
COPY packages/db/package.json        ./packages/db/package.json
COPY packages/types/package.json     ./packages/types/package.json
COPY packages/validation/package.json ./packages/validation/package.json
COPY apps/web/package.json           ./apps/web/package.json

# Install all workspace deps (including devDependencies needed for the build)
RUN npm ci --include=optional && mkdir -p apps/web/node_modules

# ─── Stage 2: Build ───────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS builder

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*


WORKDIR /repo

# Copy installed node_modules from deps stage
COPY --from=deps /repo/node_modules            ./node_modules
COPY --from=deps /repo/apps/web/node_modules   ./apps/web/node_modules

# Copy full source
COPY . .

# Dummy DB_URL so prisma generate succeeds at build-time without leaking secrets
ENV DB_URL="mysql://build-dummy:build-dummy@localhost:3306/build-dummy"
ENV DATABASE_URL="mysql://build-dummy:build-dummy@localhost:3306/build-dummy"

# Generate Prisma Client for the target Linux/ARM64 environment, then build
RUN npm run build --workspace=@turf/web

# ─── Stage 3: Production runner ───────────────────────────────────────────────
FROM node:22-bookworm-slim AS runner

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*


ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Only copy what next start needs at runtime
COPY --from=builder /repo/apps/web/.next/standalone   ./
COPY --from=builder /repo/apps/web/.next/static        ./apps/web/.next/static
COPY --from=builder /repo/apps/web/public              ./apps/web/public

# prisma schema + generated client (needed if any route calls prisma at startup)
COPY --from=builder /repo/node_modules/.prisma         ./node_modules/.prisma
COPY --from=builder /repo/node_modules/@prisma         ./node_modules/@prisma

EXPOSE 3000

CMD ["node", "apps/web/server.js"]
