# @rblocks/next

This is the Next.js integration package for reactive blocks.

## Site-wide draft preview

Enable `preview: true` in `defineApp`, set `BLOCKS_PREVIEW_SECRET` to a random secret of at least 32 characters, and set the backend's `PREVIEW_ORIGINS` to the allowed public site origins, for example `["https://www.example.com"]`. `BLOCKS_SELF_URL` must match the public site's origin, and editors must open the editor on that origin (`/rblocks/editor` of the same app), because it starts preview with a same-origin request. Preview reads drafts with the app's own machine client, so `BLOCKS_OAUTH_CLIENT_ID` needs the `content:read` scope in addition to `content:read_published`. The create-app template generates a preview secret, configures the origin and grants both scopes automatically.

Preview keeps no server-side state. When several frontend instances serve the site, give them the same `BLOCKS_PREVIEW_SECRET`, `BLOCKS_SELF_URL` and build: the sealed preview cookie depends on the first two, and Next's Draft Mode cookie on the build.

Render CMS pages with `Page`, `pageMetadata` and `LayoutSymbol`; they read published caches and follow Draft Mode when preview is enabled. Wrap the public layout in the toolbar:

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

`PreviewToolbar` uses the reactive blocks UI kit in a scoped theme/translation shell. Its position accepts `top-left`, `top-right`, `bottom-left`, or `bottom-right`. English and German labels are available; `labels` can override individual strings.

For custom server components, use `await getContentApi(app)` from `@rblocks/next/content`. This returns the same typed read API for collections and documents, choosing the request's drafts or the existing published caches. Call it outside any `use cache` function. Published `resolve()` calls cache field resolution too, including image delivery and rich text, so they can be called directly from a server component. Preview resolution remains request-scoped. Draft reads, counts, reference expansions, pagination, metadata, and symbols use the `content:read` machine token; published and cached reads keep using only the `content:read_published` token. `createContentApi` remains explicitly published-only. Custom external resolvers keep their existing behavior; use `getPreviewSession` in request-bound server code if they need the simulated date (`session.context`). Do not pass the session or `getPreviewRuntime`'s result into client components, cached functions, or server-action closures. Built-in pagination actions read the current session on every request.

The editor's external-link menu offers **Open draft** and **Open live**. Both reserve a tab, POST a form to the site's preview route (`/api/rblocks/preview`) from the editor page and then open the page path the route answers with. **Open draft** first fetches a dedicated token from Better Auth's `/preview-token` endpoint and sends it as `action=start` together with the page path and the selected date or variant pins; no token ever appears in a URL. **Open live** sends `action=exit` and needs no token. The route accepts only same-origin `POST` requests (`start`, `renew`, `settings`, `exit`); other methods answer 405. It verifies the token's signature, issuer, audience and type locally, seals the editor's identity, the token's expiry and the preview settings into an encrypted HttpOnly cookie and enables Next Draft Mode. Invalid destinations (400) and invalid or expired tokens (401) never set a cookie or enable Draft Mode. If the editor runs on another origin than the preview route, the menu shows an error instead of opening the site.

Renders do not re-check the editor: the session lasts until the token's expiry, 5 minutes by default (`PREVIEW_TOKEN_TTL_SECONDS`, maximum one hour, never beyond the editor's login session). The toolbar renews it shortly before, through the browser's editor login (`action=renew`), so editors never see it expire. Renewal is scheduled from the remaining seconds the site reports, so the browser's clock does not matter, and one tab's renewal reschedules the site's other open tabs. When the editor login refuses after logout, a ban or permission loss, the toolbar exits preview and shows "Preview ended" in its place. When the backend is unreachable, it retries with a growing delay while the session lasts. A page requested with an expired or missing session renders published content; the toolbar then renews and reloads into drafts, or ends preview. Routes need no error handling of their own.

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

Custom routes build their metadata with `previewMetadata(app, () => metadata)`. It adds `robots: { index: false, follow: false }` while previewing. The Next example's blog route demonstrates draft content and metadata.

Preview is site-wide and shared by tabs in the same browser profile. **Open live** and **Exit preview** clear it for that site; reload other tabs to see the change. The toolbar can select a date/time or reset to the real clock. Reload the page to fetch the latest saved drafts. If Apply meets an expired session, it renews the session through the browser’s existing editor login and sends the same settings again; when the login refuses, preview ends. Renewal uses the same browser-facing backend (`BLOCKS_BASE_URL`) and cookie/CORS configuration as the editor. It does not extend access after logout or permission loss. Dates are entered in the browser's timezone and stored as UTC instants. Simulated time selects variants from their current draft state, including nested symbols and document queries; it does not reconstruct past content or simulate future publication jobs. The toolbar shows the rendered variant by name and whether it is pinned or selected by schedule. Its JSONForm offers Auto, Simulate Date, or Specific; only the relevant field appears. A pin belongs to a document, including uses of that document in content queries. Navigating to another document shows that document’s own selection; returning retains the original pin. Switching variants replaces only that document’s pin. Choosing Automatic or applying a simulated date clears all pins site-wide. Specific variant restores the real clock. Collection items have draft/live state but no scheduled variants, so routes such as blog articles hide the variant selector.

`PreviewToolbar` provides a client context around its children; `Page` registers credential-free document/variant information for the rendered route and removes it on navigation. Custom document routes can do the same with `PreviewDocument` from `@rblocks/core/preview/client` and `previewDocumentInfo(page)` from `@rblocks/core/preview/server`, where `page` is the route's draft page from `runtime.page(slug)`. Register only the route’s main document, not layout or nested symbols. Framework adapters can reuse `PreviewProvider`, `PreviewDocument` and `PreviewControls` (pass `session` as `previewStatus(session)` from `@rblocks/core/preview`, or `null` once it ended, and the browser-facing Better Auth `authUrl`); the HTTP handler takes a `variants` callback to validate a selected variant’s ownership before changing the session, and `excludedPaths` with the framework's API and asset prefixes that preview never redirects to. Read drafts through `previewSource(endpoint, tokens)` from `@rblocks/core/preview/server`.

The preview token is a short-lived editor credential. Sharing preview with stakeholders (#112) is not implemented yet.

The framework-independent contracts, authorizer, HTTP handler, encrypted-session codec and draft content runtime live in `@rblocks/core/preview` and `@rblocks/core/preview/server`. Next owns the cookie, Draft Mode, routing and server-component adapters.

## Instrumentation

```ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { registerRblocks } = await import('@rblocks/next/instrumentation')
    await registerRblocks()
  }
}
```

Place this in `src/instrumentation.ts`. Next.js compiles it for the Edge Runtime too and drops the `nodejs` branch there, so keep the imports inside it. It initializes `@vercel/otel`, shared Node logging and cache invalidation subscriptions; `BLOCKS_CACHE_INVALIDATION=off` skips the subscriptions. Use `registerRblocks({ tracing: { serviceName: 'my-site' } })` for SDK options or `tracing: false` when the host already owns the SDK. See the [observability guide](https://rblocks.dev/docs/self-hosting/observability) for OTLP configuration and resolver tracing.

Run the Next example's Playwright checks with `pnpm test-e2e` for a production build, or `RBLOCKS_E2E_DEV=1 pnpm test-e2e` to include development prerender validation. The blog fixture includes image delivery so token acquisition during field resolution is exercised.
