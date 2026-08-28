FROM node:24-alpine AS base
ENV CI=TRUE
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

RUN corepack enable

FROM base AS pruner
WORKDIR /app
COPY . .
RUN npx turbo@2.10.5 prune @rblocks/next-integration --docker

FROM base AS builder
WORKDIR /app
COPY --from=pruner /app/out/json/ .
RUN --mount=type=cache,id=pnpm-store-next-integration,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
COPY tsconfig.base.json ./tsconfig.base.json
COPY vite-config.blocks.ts ./vite-config.blocks.ts
COPY formatjs-plugin.ts ./formatjs-plugin.ts
COPY next-config.blocks.mjs ./next-config.blocks.mjs

ENV TURBOPACK_STATS=1
RUN npx turbo@2.10.5 run build --filter=@rblocks/next-integration...

FROM scratch AS stats
COPY --from=builder /app/packages/next-integration/.next/diagnostics/ /.next/diagnostics/
COPY --from=builder /app/packages/next-integration/.next/static/chunks/ /.next/static/chunks/
COPY --from=builder /app/packages/next-integration/.next/app-path-routes-manifest.json /.next/app-path-routes-manifest.json
COPY --from=builder /app/packages/next-integration/.next/server/app-paths-manifest.json /.next/server/app-paths-manifest.json

FROM node:24-alpine AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0

RUN apk add --no-cache tini

WORKDIR /app
COPY --from=builder --chown=node:node /app/packages/next-integration/.next/standalone .
COPY --from=builder --chown=node:node /app/packages/next-integration/.next/static ./packages/next-integration/.next/static
COPY --from=builder --chown=node:node /app/packages/next-integration/public ./packages/next-integration/public
COPY LICENSE.md /app/LICENSE.md

LABEL org.opencontainers.image.licenses=FSL-1.1-ALv2

USER 1000:1000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["wget", "-qO", "/dev/null", "http://127.0.0.1:3000/healthz"]

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "/app/packages/next-integration/server.js"]
