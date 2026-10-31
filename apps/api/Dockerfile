# ─── Stage 1: Install dependencies ───────────────────────────────────────────
FROM node:22-bookworm-slim AS deps

WORKDIR /repo

COPY package.json package-lock.json ./
COPY packages/db/package.json         ./packages/db/package.json
COPY packages/types/package.json      ./packages/types/package.json
COPY packages/validation/package.json ./packages/validation/package.json
COPY apps/api/package.json            ./apps/api/package.json

RUN npm ci --include=optional

# ─── Stage 2: Generate Prisma client + compile TypeScript ─────────────────────
FROM node:22-bookworm-slim AS builder

WORKDIR /repo

COPY --from=deps /repo/node_modules           ./node_modules
COPY --from=deps /repo/apps/api/node_modules  ./apps/api/node_modules

COPY . .

# Dummy DATABASE_URL so prisma generate succeeds at build-time without leaking secrets
ENV DATABASE_URL="mysql://build-dummy:build-dummy@localhost:3306/build-dummy"

# Generate Prisma Client for the target runtime arch (linux/arm64 on OCI A1)
RUN npx prisma generate --schema=packages/db/prisma/schema.prisma

# Compile TypeScript → dist/
RUN npm run build --workspace=@turf/api

# ─── Stage 3: Production runner ───────────────────────────────────────────────
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production

# Copy compiled JS output
COPY --from=builder /repo/apps/api/dist ./dist

# Copy production dependencies only (no devDependencies)
COPY --from=builder /repo/node_modules  ./node_modules

# Copy Prisma schema for any runtime introspection
COPY --from=builder /repo/packages/db/prisma ./prisma

EXPOSE 5000

CMD ["node", "dist/server.js"]
