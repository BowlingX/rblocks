# @rblocks/backend

The self-hostable rblocks backend: GraphQL API (PostGraphile) over Postgres, Hocuspocus real-time collaboration server, S3 asset pipeline with imgproxy, background workers, database migrations, and the `rblocks` ops CLI.

Ships as `ghcr.io/bowlingx/rblocks-backend` for linux/amd64 and linux/arm64; the [deployment guide](https://bowlingx.github.io/rblocks/docs/self-hosting/deployment) covers tags and upgrades.

## Ops CLI

Any container argument other than `server` runs the CLI, so `docker compose run --rm -T backend <command>` works with the server's environment. The commands are listed in the [CLI reference](https://bowlingx.github.io/rblocks/docs/self-hosting/cli).

See the [root README](https://github.com/BowlingX/rblocks#readme) for local development and the [self-hosting docs](https://bowlingx.github.io/rblocks/docs/self-hosting/deployment) for deployment.

## Observability

The server and CLI initialize OpenTelemetry before loading application modules. Set `OTEL_EXPORTER_OTLP_ENDPOINT` to export HTTP, GraphQL, PostgreSQL, Redis and worker traces. Redis instrumentation covers Hocuspocus's ioredis clients when `REDIS_URL` is configured. `LOG_LEVEL` controls the shared Pino logger; `LOG_FORMAT=auto` uses pretty output in development and JSON in production. See the [observability guide](https://bowlingx.github.io/rblocks/docs/self-hosting/observability).
