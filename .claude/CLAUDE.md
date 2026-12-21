# Project: rblocks

## Commands

Run from the repo root (turbo fans out to all packages):

```bash
pnpm qa                     # Lint + format check + TypeScript (tsc --noEmit)
pnpm fix                    # oxlint/oxfmt auto-fix
pnpm test                   # Vitest (unit + Storybook tests)
pnpm test-db                # Backend tests against the local database
pnpm fallow-audit           # Fallow quality gate (dead code, dups, complexity)
```

Deployment E2E (several instances, two releases, a fake Cloudflare CDN on a local kind cluster; see `packages/deployment-e2e/README.md`):

```bash
pnpm --filter @rblocks/deployment-e2e run cluster:up   # Build the images, create the cluster, provision, deploy
pnpm --filter @rblocks/deployment-e2e run e2e          # Playwright against the running cluster
pnpm --filter @rblocks/deployment-e2e run cluster:down # Delete the cluster
```

Fallow audit is a real quality gate: always refactor findings away instead of suppressing them.

## Comments Policy

- **Do not comment code by default**; Clean, well-named code is preferred over commented code.
- **No mdashes** — Do not use mdashes (`—`) in comments, documentation or other places. Use regular dashes (`-` or `;`) instead.
- **Only documentation comments** — Comments are allowed ONLY when they serve e.g. Storybook/react-props/documentation generation:
  - JSDoc on component props (`/** Description for Storybook controls */`); ONLY if the prop is not self-explanatory
  - JSDoc on the component itself (renders in Storybook docs)
  - Comments on stories or story files for documentation rendering; Keep them precise and short or leave them out
- **SQL: `comment on` is the documentation** — In migrations, document functions/tables/columns via `comment on ...` statements (PostGraphile surfaces them as GraphQL descriptions). Write them for API consumers: one or two sentences, including null semantics (e.g. "Null for non-page documents."). `--` comments are only for non-obvious design decisions (the why, never the what) and must stay SHORT — a few lines, not a design document.

## Issues / Ticket tracking

When referred to issues, you can find those within the https://github.com/BowlingX/rblocks project (use the `gh` cli).
