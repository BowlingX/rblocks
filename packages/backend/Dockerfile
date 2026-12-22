FROM ghcr.io/pnpm/pnpm:12.24.0-alpine@sha256:be6ceded242afcd0bfc9343fc26791ba159b869053a1ec58bd360d0590908671 AS pnpm

FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS base
ENV CI=TRUE
COPY --from=pnpm /opt/pnpm /opt/pnpm
RUN ln -s /opt/pnpm/pnpm /usr/local/bin/pnpm && apk add --no-cache libc6-compat

FROM base AS pruner
WORKDIR /app
COPY . .
RUN npx turbo@2.11.17 prune @rblocks/backend --docker

FROM base AS installer
WORKDIR /app
COPY --from=pruner /app/out/json/ .
RUN --mount=type=cache,id=pnpm-store-backend,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
COPY tsconfig.base.json ./tsconfig.base.json
COPY tsconfig.lib.json ./tsconfig.lib.json
COPY tsconfig.css-modules.json ./tsconfig.css-modules.json
COPY vite-config.blocks.ts ./vite-config.blocks.ts
COPY formatjs-plugin.ts ./formatjs-plugin.ts
RUN npx turbo@2.11.17 run build --filter=@rblocks/backend...


FROM base AS pruned-deps
RUN --mount=type=bind,from=installer,source=/app,target=/app \
    node /app/packages/backend/nft-prune.ts /app /app/packages/backend /pruned

FROM anchore/syft:v1.55.0@sha256:4cc92b64ca74ffca4c94d4c8fcc01f217731375300be14d0b6eeb2e82eaa110a AS syft

FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS runner-base
RUN apk upgrade --no-cache && apk add --no-cache perl tini && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

FROM runner-base AS compliance
COPY --from=syft /syft /usr/local/bin/syft
RUN --mount=type=bind,source=scripts,target=/tools \
    --mount=type=bind,from=installer,source=/app,target=/lookup \
    --mount=type=bind,from=pruned-deps,source=/pruned,target=/scanroot/app \
    --mount=type=bind,from=runner-base,source=/usr/local/bin/node,target=/scanroot/usr/local/bin/node \
    sh /tools/container-compliance.sh backend

FROM runner-base AS runner
RUN addgroup -S -g 10001 backend && adduser -S -u 10001 -G backend backend
WORKDIR /app
COPY --from=pruned-deps /pruned/node_modules ./node_modules
COPY --from=pruned-deps /pruned/packages/backend/node_modules ./packages/backend/node_modules
COPY --from=pruned-deps /pruned/packages/core/node_modules ./packages/core/node_modules
COPY --from=installer /app/packages/backend/dist ./packages/backend/dist
COPY --from=pruned-deps /pruned/packages/core/dist ./packages/core/dist
COPY --from=installer /app/packages/backend/package.json ./packages/backend/package.json
COPY --from=installer /app/packages/core/package.json ./packages/core/package.json
COPY --from=installer /app/packages/backend/migrations ./packages/backend/migrations
COPY --from=installer /app/packages/backend/.gmrc ./packages/backend/.gmrc
COPY packages/backend/docker-entrypoint.sh ./packages/backend/docker-entrypoint.sh
COPY packages/backend/container-profile.sh ./packages/backend/container-profile.sh
COPY packages/backend/rblocks.sh /usr/local/bin/rblocks
COPY LICENSE.md /app/LICENSE.md
COPY --from=compliance /licenses /licenses

WORKDIR /app/packages/backend
USER 10001:10001
ARG RBLOCKS_VERSION=0.0.0-dev
ENV ENV=/app/packages/backend/container-profile.sh \
    RBLOCKS_CLI_NAME=rblocks \
    RBLOCKS_VERSION=$RBLOCKS_VERSION \
    NODE_ENV=production

LABEL org.opencontainers.image.licenses=MPL-2.0 \
      org.opencontainers.image.source=https://github.com/BowlingX/rblocks

EXPOSE 9005
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["/bin/sh", "-c", "wget -qO /dev/null \"http://127.0.0.1:${PORT:-9005}/healthz\" || exit 1"]
ENTRYPOINT ["/sbin/tini", "--", "./docker-entrypoint.sh"]
CMD ["server"]
