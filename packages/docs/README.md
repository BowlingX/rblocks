# @rblocks/docs

The rblocks documentation site uses [Fumadocs](https://fumadocs.dev). Edit pages in `content/docs` and update the section's `meta.json` when you add or remove a page.

Run these commands from the repository root.

```bash
pnpm --filter @rblocks/docs dev
```

The landing page is served at `/` and the docs at `/docs/`. The Storybook nav link points at `/storybook/` in builds and at the core dev Storybook (http://localhost:6007) in dev.

## Check changes

```bash
pnpm --filter @rblocks/docs qa
pnpm --filter @rblocks/docs lint-ts
pnpm --filter @rblocks/docs build
```

The production build compiles the MDX and Twoslash examples and exports the site to `packages/docs/out`. Check diagrams in a browser because Mermaid renders on the client.

## GitHub Pages

`.github/workflows/docs-pages.yml` deploys `main` to https://bowlingx.github.io/rblocks/ with the core Storybook at `/storybook/`, which composes the MCP Storybook from `/storybook/mcp/`. To build the same layout into `site/` at the repo root and preview it:

```bash
pnpm pages:build
pnpm dlx serve site
```
