FROM node:24-alpine AS base
ENV CI=TRUE
RUN corepack enable && apk add --no-cache libc6-compat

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
COPY vite-config.blocks.ts ./vite-config.blocks.ts
COPY formatjs-plugin.ts ./formatjs-plugin.ts
RUN npx turbo@2.10.5 run build --filter=@rblocks/backend...


FROM base AS pruned-deps
WORKDIR /app
COPY --from=installer /app /app
RUN node packages/backend/nft-prune.ts /app /app/packages/backend /pruned

FROM node:24-alpine AS runner
RUN apk add --no-cache perl tini && \
    addgroup -S -g 10001 backend && adduser -S -u 10001 -G backend backend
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

RUN printf '#!/bin/sh\ncd /app/packages/backend || exit 1\nexec node dist/cli.js "$@"\n' > /usr/local/bin/rblocks && \
    chmod 755 /usr/local/bin/rblocks

WORKDIR /app/packages/backend
USER 10001:10001
ENV ENV=/app/packages/backend/container-profile.sh \
    RBLOCKS_CLI_NAME=rblocks \
    NODE_ENV=production

LABEL org.opencontainers.image.licenses=FSL-1.1-ALv2

EXPOSE 9005
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["wget", "-qO", "/dev/null", "http://127.0.0.1:9005/healthz"]
ENTRYPOINT ["/sbin/tini", "--", "./docker-entrypoint.sh"]
CMD ["server"]
