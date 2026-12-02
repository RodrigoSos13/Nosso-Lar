# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 SHARP_IGNORE_GLOBAL_LIBVIPS=1
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && chown node:node /app && install -d -o node -g node /app/storage

FROM base AS deps
COPY --chown=node:node package.json package-lock.json ./
USER node
RUN npm ci

FROM deps AS tools
COPY --chown=node:node . .
RUN npm run generate

FROM tools AS build
RUN npm run build

FROM base AS production
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 MEDIA_ROOT=/app/storage
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --chown=node:node scripts/validate-runtime.mjs ./validate-runtime.mjs
USER node
EXPOSE 3000
CMD ["sh", "-c", "node validate-runtime.mjs && exec node server.js"]
