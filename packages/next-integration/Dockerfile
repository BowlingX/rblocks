FROM ghcr.io/pnpm/pnpm:12.22.0-alpine@sha256:54164442d1219cc54b6d16af9d52d15a6fa710e7e724024956487b7fc84416eb AS pnpm

FROM node:26.13.0-alpine@sha256:8996bb5821d62a8fd9bb27c1cb07462f3fdce6e47d640c6a881ead0b064ce216 AS base
ENV CI=TRUE
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

COPY --from=pnpm /opt/pnpm /opt/pnpm
RUN ln -s /opt/pnpm/pnpm /usr/local/bin/pnpm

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
COPY tsconfig.lib.json ./tsconfig.lib.json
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

FROM anchore/syft:v1.55.0@sha256:4cc92b64ca74ffca4c94d4c8fcc01f217731375300be14d0b6eeb2e82eaa110a AS syft

FROM node:26.13.0-alpine@sha256:8996bb5821d62a8fd9bb27c1cb07462f3fdce6e47d640c6a881ead0b064ce216 AS runner-base
RUN apk add --no-cache tini

FROM runner-base AS compliance
COPY --from=syft /syft /usr/local/bin/syft
RUN --mount=type=bind,source=scripts,target=/tools \
    --mount=type=bind,from=builder,source=/app,target=/lookup \
    --mount=type=bind,from=builder,source=/app/packages/next-integration/.next/standalone,target=/scanroot/app \
    --mount=type=bind,from=runner-base,source=/usr/local/bin/node,target=/scanroot/usr/local/bin/node \
    sh /tools/container-compliance.sh frontend

FROM runner-base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0

WORKDIR /app
COPY --from=builder --chown=node:node /app/packages/next-integration/.next/standalone .
COPY --from=builder --chown=node:node /app/packages/next-integration/.next/static ./packages/next-integration/.next/static
COPY --from=builder --chown=node:node /app/packages/next-integration/public ./packages/next-integration/public
COPY LICENSE.md /app/LICENSE.md
COPY --from=compliance /licenses /licenses

LABEL org.opencontainers.image.licenses=MPL-2.0

USER 1000:1000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["/bin/sh", "-c", "wget -qO /dev/null \"http://127.0.0.1:${PORT:-3000}/healthz\" || exit 1"]

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "--no-experimental-webstorage", "/app/packages/next-integration/server.js"]
