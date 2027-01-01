# @rblocks/docs

The reactive blocks documentation site uses [Fumadocs](https://fumadocs.dev). Edit pages in `content/docs` and update the section's `meta.json` when you add or remove a page.

Run these commands from the repository root.

```bash
pnpm --filter @rblocks/docs dev
```

The landing page is served at `/` and the docs at `/docs/`. The Storybook nav link points at `/storybook/` in builds and at the core dev Storybook (http://localhost:6007) in dev.

## Check changes

```bash
pnpm --filter @rblocks/docs qa
pnpm --filter @rblocks/docs lint-ts
pnpm --filter @rblocks/docs test
pnpm --filter @rblocks/docs build
```

The production build compiles the MDX and Twoslash examples and exports the site to `packages/docs/out`. Check diagrams in a browser because Mermaid renders on the client.

## Changelog

`/changelog/` reads `content/releases/<commit>.json` at build time. You can edit the headline and package summaries directly. Running or building the docs requires no model or GitHub credentials.

The timeline groups builds by month. Each package has its own static page, such as `/changelog/backend/`. Both views open with the ten latest builds. Numbered pages count from the oldest build, so links to an entry keep working.

On `main`, the Release workflow waits for the backend image if one is due. It groups package tags by release commit and sends just the matching sections of their changelogs to Claude in one request. Git supplies the versions and date. The script checks GitHub for published releases before adding links.

The **Write changelog** job uses the `github-pages` environment on `main`. Set `ANTHROPIC_FEDERATION_RULE_ID` and `ANTHROPIC_ORGANIZATION_ID` as environment variables. The [workload identity rule](https://platform.claude.com/keys/workload-identity) uses GitHub's OIDC issuer, audience `https://api.anthropic.com`, repository `BowlingX/rblocks` and environment `github-pages`. Allow both pushes and manual runs. The **Save changelog** job then commits the entry to `main` from the `release` environment.

The script asks Claude to correct copy that breaks the length limits, up to three attempts in all. If generation fails, the release stays published and Pages uses the existing entries. Rerun the failed job to add the missing build. Pages uses `packages: read` to link each backend tag to its exact container version. If the registry is unavailable, the pull command stays copyable without a link.

### Preview or backfill

Use a checkout with the full Git history and tags. For generation, sign in with the GitHub CLI and configure the Anthropic SDK locally. The preview reads the JSON plan from `super-release` and prints the copy without writing files or posting a comment.

```bash
pnpm --filter @rblocks/docs changelog --preview
pnpm --filter @rblocks/docs changelog --latest 20
pnpm --filter @rblocks/docs changelog --sha <full-release-commit>
```

`--latest 20` fills gaps in the 20 most recent builds. Existing files are skipped unless you add `--force`. Review the generated files before committing a backfill.

## GitHub Pages

`.github/workflows/docs-pages.yml` deploys `main` to https://rblocks.dev/ with the core Storybook at `/storybook/`, which composes the MCP Storybook from `/storybook/mcp/`. To build the same layout into `site/` at the repo root and preview it:

```bash
pnpm pages:build
pnpm dlx serve site
```
