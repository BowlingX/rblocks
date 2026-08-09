# rblocks

![Health](.github/badges/health.svg) ![Styling](.github/badges/styling.svg)

> A schema-first, real-time collaborative React CMS — self-hostable and AI-native.

**rblocks** (reactive-blocks) turns [Zod](https://zod.dev) schemas into a fully functional collaborative content editor. Define your content model once — TypeScript types, validation, and the editor UI are all derived from it.

- **Schema-first** — one `defineComponent` schema per component drives prop types (`PropsOf`), runtime validation, and the generated editing UI.
- **Real-time collaborative** — multiplayer editing built on Yjs and Hocuspocus: presence, variants, symbols, and a publish workflow.
- **AI-native** — a built-in [MCP](https://modelcontextprotocol.io) server makes AI agents first-class content authors, collaborating live alongside humans.
- **Self-hostable** — Node + Postgres backend (GraphQL via PostGraphile), S3-compatible asset pipeline, prebuilt Docker images.

## Repository layout

| Package                                                  | Description                                                                | Health                                                  | Coverage                                                  |
| -------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------- |
| [`packages/core`](packages/core)                         | The framework: schema system, visual editor, collaboration runtime, UI kit | ![Health](.github/badges/health-core.svg)               | ![Coverage](.github/badges/coverage-core.svg)             |
| [`packages/backend`](packages/backend)                   | GraphQL API, collaboration server, asset pipeline, workers, ops CLI        | ![Health](.github/badges/health-backend.svg)            | ![Coverage](.github/badges/coverage-backend.svg)          |
| [`packages/mcp`](packages/mcp)                           | MCP server exposing documents, assets, and schemas to AI agents            | ![Health](.github/badges/health-mcp.svg)                | ![Coverage](.github/badges/coverage-mcp.svg)              |
| [`packages/next-integration`](packages/next-integration) | Reference DEMO Next.js host app (editor + public rendering)                | ![Health](.github/badges/health-next-integration.svg)   | ![Coverage](.github/badges/coverage-next-integration.svg) |
| [`packages/docs`](packages/docs)                         | Documentation site                                                         | —                                                       | —                                                         |
| [`packages/example`](packages/example)                   | Minimal `@rblocks/core` consumer                                           | —                                                       | —                                                         |

## Development

Requires Node 24+, [pnpm](https://pnpm.io), and Docker.

```bash
pnpm install
docker compose up -d                            # Postgres, MinIO, imgproxy, Redis, Mailcrab
pnpm --filter @rblocks/backend migrate-apply    # apply database migrations
pnpm --filter @rblocks/backend fixtures:import  # local users & OAuth clients
pnpm --filter @rblocks/backend dev              # API + collaboration server on :9005
pnpm --filter @rblocks/next-integration dev     # editor + site on :3000
```

Log in at `http://localhost:3000/editor` with the local fixtures user `admin@localhost.com` / `admin`.

The documentation lives in [`packages/docs`](packages/docs) (`pnpm --filter @rblocks/docs dev`).

## Docker images

- `ghcr.io/bowlingx/rblocks-backend` — the backend, usable as-is; run `rblocks --help` inside the container for the ops CLI.
- `ghcr.io/bowlingx/rblocks-frontend` — the reference host app, intended as a demo/starting point.

## Status

Early stage, pre-release: APIs, schemas, and the database layout may still change without notice.

## License

rblocks is [Fair Source](https://fair.io/), licensed under the [Functional Source License, Version 1.1, Apache 2.0 Future License](LICENSE.md) (`FSL-1.1-ALv2`). In short: you may read, run, self-host, modify, and redistribute it for any purpose except offering a competing product or service — and each release automatically becomes Apache 2.0 two years after publication.
