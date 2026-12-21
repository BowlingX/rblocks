FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS base
ENV CI=true
ENV NEXT_TELEMETRY_DISABLED=1
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN npm install --global corepack@0.36.0 && corepack enable

FROM base AS builder
WORKDIR /app
ARG NPM_TOKEN
COPY package.json {{PM_LOCKFILE}} pnpm-workspace.yaml* .npmrc* .yarnrc.yml* ./
RUN if printenv NPM_TOKEN > /dev/null; then \
      echo '//registry.npmjs.org/:_authToken=${NPM_TOKEN}' > "$HOME/.npmrc"; \
    fi && \
    {{PM_FROZEN_INSTALL}} && \
    rm -f "$HOME/.npmrc"
COPY . .
ENV NODE_ENV=production
ARG RAILWAY_GIT_COMMIT_SHA
ARG NEXT_DEPLOYMENT_ID=$RAILWAY_GIT_COMMIT_SHA
RUN mkdir -p public && {{PM_RUN}} build

FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS runner
RUN apk upgrade --no-cache && apk add --no-cache tini && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=::
ENV PORT=3000
WORKDIR /app
ARG RAILWAY_GIT_COMMIT_SHA
ARG NEXT_DEPLOYMENT_ID=$RAILWAY_GIT_COMMIT_SHA
ENV NEXT_DEPLOYMENT_ID=$NEXT_DEPLOYMENT_ID
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["/bin/sh", "-c", "wget -qO /dev/null \"http://127.0.0.1:${PORT:-3000}/healthz\" || exit 1"]
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "--no-experimental-webstorage", "server.js"]
