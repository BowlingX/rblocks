# @rblocks/backend

The self-hostable rblocks backend: GraphQL API (PostGraphile) over Postgres, Hocuspocus real-time collaboration server, S3 asset pipeline with imgproxy, background workers, database migrations, and the `rblocks` ops CLI.

Ships as `ghcr.io/bowlingx/rblocks-backend` (multi-arch: linux/amd64 and linux/arm64). Release tags follow the backend package version (`0.1.0`, `0.1`, `latest`); pushes to `develop` publish `dev-<sha>` snapshots. `docker run --rm ghcr.io/bowlingx/rblocks-backend:<tag> --version` prints the version, and `GET /healthz` returns it as `version`.

## Ops CLI

Any container argument other than `server` runs the CLI, so `docker compose run --rm -T backend <command>` works with the server's environment. The commands are listed in the [CLI reference](https://bowlingx.github.io/rblocks/docs/self-hosting/cli).

See the [root README](https://github.com/BowlingX/rblocks#readme) for local development and the [self-hosting docs](https://bowlingx.github.io/rblocks/docs/self-hosting/deployment) for deployment.
