<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/logo/reactive-blocks-logo-dark-adaptive.svg">
  <img src="brand/logo/reactive-blocks-logo-light.svg" alt="reactive blocks" width="240">
</picture>

# reactive blocks (rblocks)

A schema-first, real-time collaborative React CMS, self-hostable and AI-native.

**[Quick start](https://rblocks.dev/docs/quick-start)** · [Docs](https://rblocks.dev/docs) · [Demo](https://rblocks.dev/demo)

![Health](https://github.com/BowlingX/rblocks/raw/badges/health.svg) ![Styling](https://github.com/BowlingX/rblocks/raw/badges/styling.svg)

</div>

**reactive blocks** (rblocks) turns [Zod](https://zod.dev) schemas into a fully functional collaborative content editor. Define your content model once — TypeScript types, validation, and the editor UI are all derived from it.

- **Schema-first** — one `defineComponent` schema per component drives prop types (`PropsOf`), runtime validation, and the generated editing UI.
- **Real-time collaborative** — multiplayer editing built on Yjs and Hocuspocus: presence, variants, symbols, and a publish workflow.
- **AI-native** — a built-in [MCP](https://modelcontextprotocol.io) server makes AI agents first-class content authors, collaborating live alongside humans.
- **Self-hostable** — Node + Postgres backend (GraphQL via PostGraphile), S3-compatible asset pipeline, prebuilt Docker images.

## Getting started

```bash
pnpm create @rblocks my-site
# or: npm create @rblocks@latest my-site / yarn create @rblocks my-site
```

This scaffolds a Next.js site with the editor, public page rendering and the MCP endpoint, plus a Docker Compose stack for the backend and its services; it then installs dependencies, starts the stack, migrates the database and creates your admin account. The [quick start](https://rblocks.dev/docs/quick-start) walks through the first login and page.

## Repository layout

| Package                                                  | Description                                                                | Health                                                                                | Coverage                                                                                  |
| -------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [`packages/core`](packages/core)                         | The framework: schema system, visual editor, collaboration runtime, UI kit | ![Health](https://github.com/BowlingX/rblocks/raw/badges/health-core.svg)             | ![Coverage](https://github.com/BowlingX/rblocks/raw/badges/coverage-core.svg)             |
| [`packages/backend`](packages/backend)                   | GraphQL API, collaboration server, asset pipeline, workers, ops CLI        | ![Health](https://github.com/BowlingX/rblocks/raw/badges/health-backend.svg)          | ![Coverage](https://github.com/BowlingX/rblocks/raw/badges/coverage-backend.svg)          |
| [`packages/mcp`](packages/mcp)                           | MCP server exposing documents, assets, and schemas to AI agents            | ![Health](https://github.com/BowlingX/rblocks/raw/badges/health-mcp.svg)              | ![Coverage](https://github.com/BowlingX/rblocks/raw/badges/coverage-mcp.svg)              |
| [`packages/native-bridge`](packages/native-bridge)       | Native editor bridge: message protocol, web view transport, native page    | ![Health](https://github.com/BowlingX/rblocks/raw/badges/health-native-bridge.svg)    | ![Coverage](https://github.com/BowlingX/rblocks/raw/badges/coverage-native-bridge.svg)    |
| [`packages/next`](packages/next)                         | Next.js integration: `@rblocks/next` wires pages, editor, API and caching  | ![Health](https://github.com/BowlingX/rblocks/raw/badges/health-next.svg)             | ![Coverage](https://github.com/BowlingX/rblocks/raw/badges/coverage-next.svg)             |
| [`packages/next-integration`](packages/next-integration) | Reference DEMO Next.js host app (editor + public rendering)                | ![Health](https://github.com/BowlingX/rblocks/raw/badges/health-next-integration.svg) | ![Coverage](https://github.com/BowlingX/rblocks/raw/badges/coverage-next-integration.svg) |
| [`packages/create`](packages/create)                     | `pnpm create @rblocks`: scaffolds a Next.js site plus the Docker stack     | ![Health](https://github.com/BowlingX/rblocks/raw/badges/health-create.svg)           | ![Coverage](https://github.com/BowlingX/rblocks/raw/badges/coverage-create.svg)           |
| [`packages/docs`](packages/docs)                         | Documentation site                                                         | —                                                                                     | —                                                                                         |

## Development

Requires Node 22+, [pnpm](https://pnpm.io), and Docker.

```bash
pnpm install
docker compose up -d                            # Postgres, RustFS (S3), imgproxy, Mailcrab, Dex (OIDC), Jaeger
pnpm --filter @rblocks/backend migrate-apply    # apply database migrations
pnpm --filter @rblocks/backend fixtures:import  # local users & OAuth clients
pnpm --filter @rblocks/backend dev              # API + collaboration server on :9005
pnpm --filter @rblocks/next-integration dev     # editor + site on :3000
```

Log in at `http://localhost:3000/rblocks/editor` with the local fixtures user `admin@localhost.com` / `admin`.

The fixtures also register the local Dex identity provider (`dex`, role mapping on the `groups` claim). Its users in [`dex/config.yaml`](dex/config.yaml) sign in with the password `password` once they are invited.

Local traces appear in [Jaeger](http://localhost:16686). The backend and Next.js app enable OTLP in development and share structured logs with trace IDs. See the [observability guide](https://rblocks.dev/docs/self-hosting/observability) for log levels, sampling, resolver inputs and production setup.

The documentation lives in [`packages/docs`](packages/docs) (`pnpm --filter @rblocks/docs dev`).

## Docker images

- `ghcr.io/bowlingx/rblocks-backend` — the backend, usable as-is; run `rblocks --help` inside the container for the ops CLI. Tags and upgrades are covered in the [deployment guide](https://rblocks.dev/docs/self-hosting/deployment).
- `ghcr.io/bowlingx/rblocks-frontend` — the reference host app; Just for demo purposes / development & testing

## Releasing

Releases run from `main` with [super-release](https://github.com/BowlingX/super-release), driven by conventional commits. A pull request from `develop` to `main` receives a comment with the next version of every package and its release notes; merging it publishes the npm packages, tags each package, builds the versioned backend image and merges `main` back into `develop`.

`main` and `develop` only take approved pull requests. The Release workflow pushes to both with `RELEASE_DEPLOY_KEY`, a deploy key that bypasses this rule. It is a secret of the `release` environment, which only `main` can use, so a dry run has to start from `main` too.

## Status

reactive blocks is at 0.x: APIs, schemas and the database layout will still change between minor releases.

## Attribution

Thank you, [Roxy Velez](https://www.roxyvelez.com/) for contributing the reactive blocks Logo

## License

Copyright © 2025-present David Heidrich. reactive blocks is open source, licensed under the [Mozilla Public License 2.0](LICENSE.md) (`MPL-2.0`). In short: use, modify, and redistribute it freely, including in proprietary applications; only modifications to MPL-licensed files themselves must remain available under MPL-2.0 when distributed. The entire repository history is licensed under MPL-2.0, including commits that predate this notice and still contain the earlier FSL-1.1-ALv2 license text; that license was never operative, since no version of reactive blocks was released or distributed before the switch.

The reactive blocks logo is not part of the open source license: Copyright (c) David Heidrich. This covers the files in [`brand/`](brand) and the logo's source files in `@rblocks/core`, which say so at the top. The logo may be used and redistributed unmodified as part of reactive blocks.
