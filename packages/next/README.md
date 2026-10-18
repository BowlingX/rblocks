# @rblocks/next

This is the Next.js integration package for rblocks.

## Site-wide draft preview

Enable `preview: true` in `defineApp`, set `BLOCKS_PREVIEW_SECRET` to a random secret of at least 32 characters, and set the backend's `PREVIEW_ORIGINS` to the allowed public site origins, for example `["https://www.example.com"]`. `BLOCKS_SELF_URL` must match the public site's origin. The create-app template generates a preview secret and configures the origin automatically.

Use `Page` and `pageMetadata` for routes that should follow preview mode, and wrap the public layout in the toolbar:

```tsx
import { LayoutSymbol, Page, PreviewToolbar, pageMetadata } from '@rblocks/next'
import { app } from './rblocks'

// Public layout, inside its normal HTML/body:
<PreviewToolbar app={app} position="bottom-right" locale="en">
  <LayoutSymbol app={app} slug="/layout/header" as="header" />
  {children}
</PreviewToolbar>

// Page route (pass route segments for nested pages):
<Page app={app} />

// generateMetadata:
return pageMetadata(app, (meta) => ({ title: meta?.fields.title }))
```

`PreviewToolbar` uses the rblocks UI kit in a scoped theme/translation shell. Its position accepts `top-left`, `top-right`, `bottom-left`, or `bottom-right`. English and German labels are available; `labels` can override individual strings. `PublishedPage` and `publishedPageMetadata` remain explicitly published-only.

For custom server components, use `await getContentApi(app)` from `@rblocks/next/content`. This returns the same typed read API for collections and documents, choosing the request's drafts or the existing published caches. Call it outside any `use cache` function. Published `resolve()` calls cache field resolution too, including image delivery and rich text, so they can be called directly from a server component. Preview resolution remains request-scoped. Draft reads, counts, reference expansions, pagination, metadata, and symbols use the editor's read-only credential. `createContentApi` remains explicitly published-only. Custom external resolvers keep their existing behavior; use `getPreviewSession` or `getPreviewRuntime` in request-bound server code if they need the simulated date. Do not pass either object into client components, cached functions, or server-action closures. Built-in pagination actions read the current session on every request.

The editor's external-link menu offers **Open draft** and **Open live**. Its **Open draft** action fetches a dedicated token from Better Auth's `/preview-token` endpoint, then opens `/api/rblocks/preview?accessToken=…&next=/page`. The route verifies the signature, audience, current editor session and permissions, seals the token/context in an HttpOnly cookie, enables Next Draft Mode and redirects to a local page URL without the token. Settings and exit use same-origin POST requests. The token is read-only, expires after 15 minutes by default (`PREVIEW_TOKEN_TTL_SECONDS`, maximum one hour), and stops working on logout, bans or permission loss. Expired sessions never silently fall back to published data; custom content readers throw `PreviewAccessError`, which the host can handle with `<PreviewExpired app={app} />` or its own error UI. The standard `Page` displays an expiry message and an exit action.

Collections with standalone pages can provide a typed `previewUrl` in `defineCollection`. The item editor shows the same launch menu for saved items, including while the form has unsaved edits. Draft preview opens the last saved version. The callback receives persisted data from the chosen draft/live source, so changed slugs open the correct route:

```ts
const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  publishable: true,
  publicRead: true,
  fields: field.object({ title: field.string(), slug: field.string() }),
  previewUrl: ({ data }) => `/blog/${encodeURIComponent(data.slug)}`,
})
```

Custom routes should also set `robots: { index: false, follow: false }` in their metadata when `getPreviewSession(app)` returns a session. The Next example's blog route demonstrates draft content, metadata and expired-preview handling.

Preview is site-wide and shared by tabs in the same browser profile. **Open live** and **Exit preview** clear it for that site; reload other tabs to see the change. The toolbar can select a date/time or reset to the real clock. Reload the page to fetch the latest saved drafts. If the preview credential expires while the controls are open, Apply requests a new token through the browser’s existing editor login and retries once. Failed renewal stays in the popover with the entered settings intact; sign in to the editor and try Apply again. Renewal uses the same browser-facing backend (`BLOCKS_BASE_URL`) and cookie/CORS configuration as the editor. It does not extend access after logout or permission loss. Dates are entered in the browser's timezone and stored as UTC instants. Simulated time selects variants from their current draft state, including nested symbols and document queries; it does not reconstruct past content or simulate future publication jobs. The toolbar shows the rendered variant by name and whether it is pinned or selected by schedule. Its JSONForm offers Auto, Simulate Date, or Specific; only the relevant field appears. A pin belongs to a document, including uses of that document in content queries. Navigating to another document shows that document’s own selection; returning retains the original pin. Switching variants replaces only that document’s pin. Choosing Automatic or applying a simulated date clears all pins site-wide. Specific variant restores the real clock. Collection items have draft/live state but no scheduled variants, so routes such as blog articles hide the variant selector.

`PreviewToolbar` provides a client context around its children; `Page` registers credential-free document/variant information for the rendered route and removes it on navigation. Custom document routes can do the same with `PreviewDocument` from `@rblocks/core/preview/client` and `fetchPreviewVariants(runtime.source, documentId)` from `@rblocks/core/preview/server`. Register only the route’s main document, not layout or nested symbols. Framework adapters can reuse `PreviewProvider`, `PreviewDocument`, and `PreviewControls`; the HTTP handler accepts a `variants` callback to validate a selected variant’s ownership before changing the session.

The default telemetry setup redacts `accessToken` query values before exporting spans. Configure ingress/access logs to redact that query parameter as well. The URL token is a short-lived editor credential, not a stakeholder sharing link. Shared preview grants (#112) are not implemented.

The framework-independent contracts, authorizer, HTTP handler, encrypted-session codec and draft content runtime live in `@rblocks/core/preview` and `@rblocks/core/preview/server`. Next owns the cookie, Draft Mode, routing and server-component adapters.

## Instrumentation

```ts
import { createRegister } from '@rblocks/next/instrumentation'

export const register = createRegister()
```

Place this in `src/instrumentation.ts`. It initializes `@vercel/otel`, shared Node logging and cache invalidation subscriptions. Use `createRegister({ tracing: { serviceName: 'my-site' } })` for SDK options or `tracing: false` when the host already owns the SDK. See the [observability guide](https://bowlingx.github.io/rblocks/self-hosting/observability) for OTLP configuration and resolver tracing.

Run the Next example's Playwright checks with `pnpm test-e2e` for a production build, or `RBLOCKS_E2E_DEV=1 pnpm test-e2e` to include development prerender validation. The blog fixture includes image delivery so token acquisition during field resolution is exercised.
