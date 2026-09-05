# rblocks

![Health](.github/badges/health.svg) ![Styling](.github/badges/styling.svg)

> A schema-first, real-time collaborative React CMS — self-hostable and AI-native.

**rblocks** (reactive-blocks) turns [Zod](https://zod.dev) schemas into a fully functional collaborative content editor. Define your content model once — TypeScript types, validation, and the editor UI are all derived from it.

- **Schema-first** — one `defineComponent` schema per component drives prop types (`PropsOf`), runtime validation, and the generated editing UI.
- **Real-time collaborative** — multiplayer editing built on Yjs and Hocuspocus: presence, variants, symbols, and a publish workflow.
- **AI-native** — a built-in [MCP](https://modelcontextprotocol.io) server makes AI agents first-class content authors, collaborating live alongside humans.
- **Self-hostable** — Node + Postgres backend (GraphQL via PostGraphile), S3-compatible asset pipeline, prebuilt Docker images.

## Getting started

```bash
npx @rblocks/create-app my-site
```

This scaffolds a Next.js site with the editor, public page rendering and the MCP endpoint, plus a Docker Compose stack for the backend and its services; it then installs dependencies, starts the stack, migrates the database and creates your admin account. The [quick start](https://bowlingx.github.io/rblocks/docs/quick-start) walks through the first login and page.

## Repository layout

| Package                                                  | Description                                                                | Health                                                  | Coverage                                                  |
| -------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------- |
| [`packages/core`](packages/core)                         | The framework: schema system, visual editor, collaboration runtime, UI kit | ![Health](.github/badges/health-core.svg)               | ![Coverage](.github/badges/coverage-core.svg)             |
| [`packages/backend`](packages/backend)                   | GraphQL API, collaboration server, asset pipeline, workers, ops CLI        | ![Health](.github/badges/health-backend.svg)            | ![Coverage](.github/badges/coverage-backend.svg)          |
| [`packages/mcp`](packages/mcp)                           | MCP server exposing documents, assets, and schemas to AI agents            | ![Health](.github/badges/health-mcp.svg)                | ![Coverage](.github/badges/coverage-mcp.svg)              |
| [`packages/next`](packages/next)                         | Next.js integration: `@rblocks/next` wires pages, editor, API and caching  | ![Health](.github/badges/health-next.svg)               | ![Coverage](.github/badges/coverage-next.svg)             |
| [`packages/next-integration`](packages/next-integration) | Reference DEMO Next.js host app (editor + public rendering)                | ![Health](.github/badges/health-next-integration.svg)   | ![Coverage](.github/badges/coverage-next-integration.svg) |
| [`packages/create-app`](packages/create-app)             | `npx @rblocks/create-app`: scaffolds a Next.js site plus the Docker stack   | ![Health](.github/badges/health-create-app.svg)         | ![Coverage](.github/badges/coverage-create-app.svg)       |
| [`packages/docs`](packages/docs)                         | Documentation site                                                         | —                                                       | —                                                         |

## Development

Requires Node 24+, [pnpm](https://pnpm.io), and Docker.

```bash
pnpm install
docker compose up -d                            # Postgres, RustFS (S3), imgproxy, Mailcrab
pnpm --filter @rblocks/backend migrate-apply    # apply database migrations
pnpm --filter @rblocks/backend fixtures:import  # local users & OAuth clients
pnpm --filter @rblocks/backend dev              # API + collaboration server on :9005
pnpm --filter @rblocks/next-integration dev     # editor + site on :3000
```

Log in at `http://localhost:3000/rblocks/editor` with the local fixtures user `admin@localhost.com` / `admin`.

The documentation lives in [`packages/docs`](packages/docs) (`pnpm --filter @rblocks/docs dev`).

## Docker images

- `ghcr.io/bowlingx/rblocks-backend` — the backend, usable as-is; run `rblocks --help` inside the container for the ops CLI. Every release publishes a multi-arch (amd64, arm64) manifest tagged with the exact version (`0.1.0`), the minor line (`0.1`) and `latest`; every push to `develop` publishes `dev-<sha>`. `rblocks --version` and `GET /healthz` report the version an image was built from. `rblocks migrate` applies committed migrations only; `rblocks migrate --current` also applies the current migration, which the scaffolded stack needs until migrations are committed.
- `ghcr.io/bowlingx/rblocks-frontend` — the reference host app, intended as a demo/starting point.

## Releasing

Releases run from `main` with [super-release](https://github.com/BowlingX/super-release), driven by conventional commits.

1. Open a pull request from `develop` to `main`. The release-preview workflow comments the next version of every package and its release notes on the PR.
2. Merge with a merge commit, never a squash: the individual commit messages decide the version bumps.
3. The release workflow bumps `@rblocks/core`, `@rblocks/mcp`, `@rblocks/next`, `@rblocks/backend`, `@rblocks/cli-kit` and `@rblocks/create-app`, writes changelogs, publishes the four npm packages with restricted access, tags `<name>/v<version>`, creates GitHub releases, builds the versioned backend image and merges `main` back into `develop`.

`@rblocks/create-app` lists core, mcp and the backend as workspace devDependencies, so it is co-released whenever one of them changes and every create-app version pins exactly the versions it shipped with.

`pnpm release:dry` plans a release locally on a checkout whose branch is named `main`; dispatching the release workflow with `dry_run` does the same in CI without publishing.

When a run fails half-way:

- npm published some packages but the tags were not pushed: fix the cause and land a new bumping commit (for example a `fix:`); the registry check is disabled, so rerunning the same versions fails instead of silently skipping.
- the image build failed: dispatch the Docker Backend workflow with `ref` set to the release commit and `version` set to the backend version.
- the back-merge into `develop` conflicted: merge `main` into `develop` by hand.

The first publish of each npm package needs a granular npm access token in the `NPM_TOKEN` secret, because a trusted publisher can only be registered for a package that already exists. After that first release, register GitHub Actions (`BowlingX/rblocks`, `release.yml`) as the trusted publisher of each package, delete the secret and drop `registry-url` and `NODE_AUTH_TOKEN` from the release workflow; later releases then publish through OIDC without any stored secret.

## Status

rblocks is at 0.x: APIs, schemas and the database layout may still change between minor releases. Changelogs and GitHub releases list what changed.

## License

Copyright David Heidrich. rblocks is open source, licensed under the [Mozilla Public License 2.0](LICENSE.md) (`MPL-2.0`). In short: use, modify, and redistribute it freely, including in proprietary applications; only modifications to MPL-licensed files themselves must remain available under MPL-2.0 when distributed. The entire repository history is licensed under MPL-2.0, including commits that predate this notice and still contain the earlier FSL-1.1-ALv2 license text; that license was never operative, since no version of rblocks was released or distributed before the switch.
