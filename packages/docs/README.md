# @rblocks/docs

The rblocks documentation site, built with [Fumadocs](https://fumadocs.dev). Content lives in `content/docs`.

```bash
pnpm dev
```

The landing page is served at `/` and the docs at `/docs/`. The Storybook nav link points at `/storybook/` in builds and at the core dev Storybook (http://localhost:6007) in dev.

## GitHub Pages

`.github/workflows/docs-pages.yml` deploys `main` to https://bowlingx.github.io/rblocks/ with the core Storybook at `/storybook/`, which composes the MCP Storybook from `/storybook/mcp/`. To build the same layout into `site/` at the repo root and preview it:

```bash
pnpm pages:build
pnpm dlx serve site
```
