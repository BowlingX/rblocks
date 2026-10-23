FROM ghcr.io/pnpm/pnpm:12.15.0-alpine@sha256:f164ca19f7736a0994dae195b81756cd969542a93ef692f5ab466759d06c1da9 AS pnpm

FROM node:26.12.1-alpine@sha256:40cd011b55415bc894e45b02fdd5a5dfde056921b7d23a64c74f80497af48797 AS base
ENV CI=TRUE
COPY --from=pnpm /opt/pnpm /opt/pnpm
RUN ln -s /opt/pnpm/pnpm /usr/local/bin/pnpm && apk add --no-cache libc6-compat

FROM base AS pruner
WORKDIR /app
COPY . .
RUN npx turbo@2.10.5 prune @rblocks/backend --docker

FROM base AS installer
WORKDIR /app
COPY --from=pruner /app/out/json/ .
RUN --mount=type=cache,id=pnpm-store-backend,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
COPY tsconfig.base.json ./tsconfig.base.json
COPY tsconfig.lib.json ./tsconfig.lib.json
COPY vite-config.blocks.ts ./vite-config.blocks.ts
COPY formatjs-plugin.ts ./formatjs-plugin.ts
RUN npx turbo@2.10.5 run build --filter=@rblocks/backend...


FROM base AS pruned-deps
RUN --mount=type=bind,from=installer,source=/app,target=/app \
    node /app/packages/backend/nft-prune.ts /app /app/packages/backend /pruned

FROM anchore/syft:v1.54.1@sha256:3eb5379ba7b409c3f4069b686110527af0c47df993fa5c10d13e7cf34f49b1aa AS syft

FROM node:26.12.1-alpine@sha256:40cd011b55415bc894e45b02fdd5a5dfde056921b7d23a64c74f80497af48797 AS runner-base
RUN apk add --no-cache perl tini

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
COPY LICENSE.md /app/LICENSE.md
COPY --from=compliance /licenses /licenses

RUN printf '#!/bin/sh\ncd /app/packages/backend || exit 1\nexec node dist/cli.js "$@"\n' > /usr/local/bin/rblocks && \
    chmod 755 /usr/local/bin/rblocks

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
  CMD ["wget", "-qO", "/dev/null", "http://127.0.0.1:9005/healthz"]
ENTRYPOINT ["/sbin/tini", "--", "./docker-entrypoint.sh"]
CMD ["server"]
