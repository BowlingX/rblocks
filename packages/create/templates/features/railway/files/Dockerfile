FROM node:26.12.1-alpine@sha256:40cd011b55415bc894e45b02fdd5a5dfde056921b7d23a64c74f80497af48797 AS base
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
RUN mkdir -p public && {{PM_RUN}} build

FROM node:26.12.1-alpine@sha256:40cd011b55415bc894e45b02fdd5a5dfde056921b7d23a64c74f80497af48797 AS runner
RUN apk add --no-cache tini
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=::
ENV PORT=3000
WORKDIR /app
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["/bin/sh", "-c", "wget -qO /dev/null \"http://127.0.0.1:${PORT:-3000}/healthz\" || exit 1"]
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "--no-experimental-webstorage", "server.js"]
