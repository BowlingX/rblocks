# @rblocks/next-integration

Reference Next.js host app wiring `@rblocks/core` and the backend together: the editor under `/editor`, public page rendering, the MCP endpoint, and cache revalidation.

A demo and starting point. See the [root README](../../README.md).

## Routing

A page cannot live at the site root — the document tree requires a non-empty slug — so the homepage is a root-level page with the slug `index`, and `/` resolves to it. `/index` permanently redirects to `/` so each page keeps one canonical URL.

Both directions of that mapping live in `src/lib/cms/routing.ts`: `slugPathFromSegments` turns the catch-all segments into the slug path to fetch, and `linkHref` turns a link field value into a URL. Keep URL conventions there rather than in `@rblocks/core`, which stays routing-agnostic.
