# Changelog

## [0.28.2] - 2027-01-01

Released because its dependency `@rblocks/core` was updated.
## [0.28.1] - 2026-12-31

Released because its dependency `@rblocks/core` was updated.
## [0.28.0] - 2026-12-30

### 🚀 Features

- *(core)* Rich text fields take tables, and blocks can be added beside others
## [0.27.8] - 2026-12-29

Released because its dependency `@rblocks/backend` was updated.
## [0.27.7] - 2026-12-28

Released because its dependency `@rblocks/next` was updated (via `@rblocks/native-bridge` → `@rblocks/next`).
## [0.27.6] - 2026-12-28

Released because its dependency `@rblocks/core` was updated.
## [0.27.5] - 2026-12-27

Released because its dependency `@rblocks/core` was updated.
## [0.27.4] - 2026-12-27

Released because its dependency `@rblocks/backend` was updated.
## [0.27.3] - 2026-12-26

Released because its dependency `@rblocks/core` was updated.
## [0.27.2] - 2026-12-26

Released because its dependency `@rblocks/core` was updated.
## [0.27.1] - 2026-12-25

### 🐛 Bug Fixes

- *(deps)* Domutils 4.1.2 in the backend image, for CVE-2026-145164 and CVE-2026-145165

### 💼 Other

- Publish the npm packages publicly
## [0.27.0] - 2026-12-23

### 🚀 Features

- *(create)* Let the native app on this Mac create and start sites

### 🐛 Bug Fixes

- *(create)* A start right after a cancel waits for its end
- *(create)* Continue an interrupted setup safely, and stop, start and reconnect reliably in app mode
- *(create)* Continue an unfinished setup and retry Docker downloads
- *(create)* Register the native app and pick a free port for the site

### 📚 Documentation

- Point links to rblocks.dev
## [0.26.0] - 2026-12-22

### 🚀 Features

- *(backend)* Commit the baseline migration
## [0.25.1] - 2026-12-22

Released because its dependency `@rblocks/core` was updated.
## [0.25.0] - 2026-12-22

### 🚀 Features

- *(docs)* Add a changelog written from each release
- Check CSS module class names with the TypeScript content mapper
- *(next-integration)* Build the image with a deployment id and the Cloudflare SDK
- *(next)* Share revalidations and CDN purges between instances through Redis
- *(next)* Purge the CDN at start only while a release rolls out, when Redis tracks it
- *(create)* Build the site with the commit as its Next.js deployment id
- *(create)* Connect the server to Cloudflare through a tunnel, the backend included
- *(create)* Let Caddy answer a local tunnel port, and only that with INGRESS=tunnel
- *(create)* Add cloudflare feature that puts the site behind Cloudflare's CDN
- *(next)* Tag cached pages for Cloudflare and purge them when tags revalidate
- *(create)* Add vps feature that deploys to your own server from GitHub Actions
- *(create)* Add features to existing sites, pass the npm token as a secret mount
- *(create)* Add github-actions feature with locked actions and Dependabot
- *(create)* Add docker and dockerfile features, ask where the site is hosted

### 🐛 Bug Fixes

- *(create)* Finish an interrupted server setup, drop cached pages on restore and switch DNS in one step
- *(create)* Add the server setup with Cloudflare and pass its plan to the site
- *(create)* Use TypeScript 7.1 in the Next template
- Type-check and build on TypeScript 7.1
- Start background spans in traces of their own, outside the request that queued them
- *(create)* Wait for Ubuntu's daily apt run before installing packages
- *(create)* Name Cloudflare rules per site, leave the domain of subdomain sites alone, keep images a day
- *(create)* Send HSTS and nosniff from Caddy where the app does not
- *(create)* Check for the server in the deploy steps, where environment variables are set
- *(create)* Find the Cloudflare zone of a subdomain, tell older sites to pass the CDN settings
- *(create)* Require the admin email when a feature creates production secrets

### 🚜 Refactor

- Move the cache and CDN modules that don't depend on Next.js into core
- *(create)* Scaffold sites through the plan that add applies
- *(create)* Drop the CDN settings check, parse env lines once

### 📚 Documentation

- *(hosting)* Give Tailscale a page of its own

### ⚡ Performance

- *(create)* Rebuild only the runner stage weekly, keep PR builds out of the cache, check Postgres faster at start

### 🧪 Testing

- Run a deployment e2e with two instances, two releases and a fake CDN on kind

### ⚙️ Miscellaneous Tasks

- Run the fallow 3.59 action and drop exports of unused types
- Update fallow to 3.59 and save the health baseline per function
- Trim comments the test name and code already carry
## [0.24.11] - 2026-12-18

### 🐛 Bug Fixes

- Upgrade Alpine packages in runtime images, fail scans on critical system findings only
- Run containers on Node 26.15.1 without npm and scan images with Trivy, bump dependencies, migrate to fumadocs 17
## [0.24.10] - 2026-12-16

Released because its dependency `@rblocks/next` was updated (via `@rblocks/native-bridge` → `@rblocks/next`).
## [0.24.9] - 2026-12-15

Released because its dependency `@rblocks/backend` was updated.
## [0.24.8] - 2026-12-11

Released because its dependency `@rblocks/next` was updated.
## [0.24.7] - 2026-12-11

Released because its dependency `@rblocks/backend` was updated.
## [0.24.6] - 2026-12-10

### 🐛 Bug Fixes

- *(next)* Support Next 16.5 and bump to 16.5.1

### ⚙️ Miscellaneous Tasks

- Run MCP conformance on catalog bumps and read the catalogs once
- Define dependency versions once in a pnpm catalog
- Bump msw to 3.0.9 and drop the worker patch
- *(backend)* Bump hocuspocus to 4.10.0 and drop the awareness ownership workaround
## [0.24.5] - 2026-12-05

Released because its dependency `@rblocks/backend` was updated.
## [0.24.4] - 2026-11-29

Released because its dependency `@rblocks/backend` was updated.
## [0.24.3] - 2026-11-26

Released because its dependency `@rblocks/backend` was updated.
## [0.24.2] - 2026-11-22

Released because its dependency `@rblocks/core` was updated.
## [0.24.1] - 2026-11-21

Released because its dependency `@rblocks/backend` was updated.
## [0.24.0] - 2026-11-19

### 🚀 Features

- Per-client session handoff and configurable native client

### ⚙️ Miscellaneous Tasks

- Update fallow to 3.44, keep branch functions under the size limit
- Bump @rjsf to 6.11.1, drop --native-app-client-id
- Bumped better-auth to latest
## [0.23.3] - 2026-11-15

### 🐛 Bug Fixes

- Create skill dirs by default, pass down `loading` to tree within lookups
## [0.23.2] - 2026-11-15

### 🐛 Bug Fixes

- Allow skills from core, adjusted workspace generation
## [0.23.1] - 2026-11-15

Released because its dependency `@rblocks/core` was updated.
## [0.23.0] - 2026-11-14

### 🚀 Features

- *(native-bridge)* Resolve colors for native color fields

### 🐛 Bug Fixes

- Require zod 4.6.7
- *(core)* Update Tiptap to 3.34 and y-tiptap to 3.3

### ⚙️ Miscellaneous Tasks

- Run fallow 3.42 until the action verifies 3.43 on glibc
- Lock actions in actions.lock and update fallow to 3.43
## [0.22.11] - 2026-11-13

Released because its dependency `@rblocks/core` was updated.
## [0.22.10] - 2026-11-11

Released because its dependency `@rblocks/next` was updated (via `@rblocks/native-bridge` → `@rblocks/next`).
## [0.22.9] - 2026-11-11

Released because its dependency `@rblocks/core` was updated.
## [0.22.8] - 2026-11-08

Released because its dependency `@rblocks/backend` was updated.
## [0.22.7] - 2026-11-07

Released because its dependency `@rblocks/core` was updated.
## [0.22.6] - 2026-11-06

Released because its dependency `@rblocks/next` was updated (via `@rblocks/native-bridge` → `@rblocks/next`).
## [0.22.5] - 2026-11-06

Released because its dependency `@rblocks/next` was updated (via `@rblocks/native-bridge` → `@rblocks/next`).
## [0.22.4] - 2026-11-05

Released because its dependency `@rblocks/backend` was updated.
## [0.22.3] - 2026-11-05

Released because its dependency `@rblocks/next` was updated (via `@rblocks/native-bridge` → `@rblocks/next`).
## [0.22.2] - 2026-11-05

### 🐛 Bug Fixes

- *(core)* Join each room in a session of its own
- *(core)* Leave a room at once and rejoin it once the server closed it
- *(next)* Keep rblocks out of the Edge Runtime build of instrumentation.ts
## [0.22.1] - 2026-11-04

Released because its dependency `@rblocks/core` was updated.
## [0.22.0] - 2026-11-04

### 🚀 Features

- *(native-bridge)* Open native's routes in place in one page
## [0.21.2] - 2026-11-03

Released because its dependency `@rblocks/next` was updated (via `@rblocks/native-bridge` → `@rblocks/next`).
## [0.21.1] - 2026-11-03

Released because its dependency `@rblocks/core` was updated.
## [0.21.0] - 2026-11-03

### 🚀 Features

- *(native-bridge)* Edit richtext in place on the canvas
- *(native-bridge)* Canvas, selection, overlay, node commands and outline
- *(next)* Native page, discovery document and well-known rewrites
- *(native-bridge)* Bridge session and native page shell
- *(native-bridge)* Package skeleton

### 💼 Other

- Next apps take the formatjs plugin from the root
- Resolve the swc plugins from the root

### 🚜 Refactor

- *(native-bridge)* Report presence from the room, claim nothing
## [0.20.2] - 2026-10-30

### 🐛 Bug Fixes

- Bumped `znv` and `super-release` to latest
## [0.20.1] - 2026-10-30

### 🐛 Bug Fixes

- Answer refused GraphQL credentials with 401 and WWW-Authenticate challenges
- Upgrade Hocuspocus to 4.8.0 and yjs to 13.6.33, and check health on PORT
## [0.20.0] - 2026-10-27

### 🚀 Features

- *(create)* Scale the Railway backend and app with BACKEND_REPLICAS and APP_REPLICAS
- *(backend)* Share auth rate limits and trace collaboration over REDIS_URL

### 🐛 Bug Fixes

- Turn off Web Storage in the app images

### ⚙️ Miscellaneous Tasks

- Run Valkey for the Redis tests
## [0.19.0] - 2026-10-27

### 🚀 Features

- *(backend)* Print CLI progress and errors as JSON log lines with RBLOCKS_CLI_LOG_FORMAT=json

### 🐛 Bug Fixes

- *(create)* Treat a Railway project without services as having no domains
## [0.18.0] - 2026-10-27

### 🚀 Features

- *(next)* Sync the schema when the server starts with createRegister({ app })
- *(create)* Register Railway domains with railway:domains and add MAIL_DOMAIN

### 🐛 Bug Fixes

- *(create)* Set incremental in the template tsconfig so next does not rewrite it
- *(create)* Exempt @rblocks/* from pnpm's minimum release age

### 📚 Documentation

- Document railway:domains, MAIL_DOMAIN and the pnpm release age exemption
## [0.17.0] - 2026-10-26

### 🚀 Features

- *(create)* Add a Railway deployment feature and commit new sites
## [0.16.3] - 2026-10-26

### 🐛 Bug Fixes

- Keep msw mocks working after the service worker restarts
- Report token errors and rate limits, and keep token clients per process

### 🚜 Refactor

- *(core)* Generate the msw mocks over the client preset's typed documents

### ⚙️ Miscellaneous Tasks

- Update fallow to 3.36 and drop config entries that change nothing
- Update MCP SDK to 2.4, Storybook to 10.6.3, Vitest to 5.0.5 and msw to 3
## [0.16.2] - 2026-10-25

Released because its dependency `@rblocks/core` was updated.
## [0.16.1] - 2026-10-25

### 🐛 Bug Fixes

- *(collab)* Close the Yjs proxy, document lifecycle and awareness findings from #218
## [0.16.0] - 2026-10-24

### 🚀 Features

- Added loading skeletons for different routes and properly support DPoP

### ⚙️ Miscellaneous Tasks

- *(docs)* Publish storybook next to the docs on GitHub Pages (#254)
## [0.15.1] - 2026-10-20

Released because its dependency `@rblocks/next` was updated.
## [0.15.0] - 2026-10-19

### 🚀 Features

- Setup preview/draft rendering, #110, #111, #184, setup e2e tests #145

### 🐛 Bug Fixes

- #109, draft pages read their variant list with the page, date-fns stays out of the editor's first load, CI fallow and badge jobs use a full install

### 🚜 Refactor

- #109, preview starts with a same-origin POST, tokens are checked only at mint time and drafts are read with the app's content:read machine token

### ⚡ Performance

- Tracing loads and patches nothing unless traces have an exporter; observability review fixes
## [0.14.0] - 2026-10-18

### 🚀 Features

- Added collection publish/unpublishing, improved query performance (#237)
## [0.13.0] - 2026-10-18

### 🚀 Features

- Added collection publish/unpublishing, improved query performance (#237)
## [0.12.3] - 2026-10-17

Released because its dependency `@rblocks/core` was updated.
## [0.12.2] - 2026-10-17

### 🐛 Bug Fixes

- Restore re-homing, tree picker freshness and inspector follow-ups (#234)
- Upgrade imgproxy to v4 and bind relayed ETags to the signed rendition (#231)
- Deepsec follow-ups on the symbol trash stack (#198)

### ⚙️ Miscellaneous Tasks

- Large-site seed package (@rblocks/perf-seed) and paging fixes (#232)
- Bumped nextjs
## [0.12.1] - 2026-10-14

Released because its dependency `@rblocks/backend` was updated.
## [0.12.0] - 2026-10-13

### 🚀 Features

- #119, localized collections (createCollections factory with extracted and compiled en/de catalogs, formatjs SWC ids with literal descriptions, intl:verify in qa), core field labels translated at render time (collectionQuery/collectionPick controls, collection labels resolved late, color preset names), two-line field labels and top labels for list controls, cached form schema conversion and lazy props form, Fields/Collections Storybook overview with query and pick stories, markdown tables in Storybook MDX, localization docs for collections
- #121, #123, referenced items in one query for GraphQL and find expand, shared item reference schema, 500-value in filters
- #121, #123, resolver deadlines, cache lifetime propagation, field projection and expand in the content API, backend item validation, grid references from the reference index
- #119, #120, field search and index markers, schema-derived index spec, collection storage
## [0.11.2] - 2026-10-11

Released because its dependency `@rblocks/core` was updated.
## [0.11.1] - 2026-10-11

Released because its dependency `@rblocks/core` was updated.
## [0.11.0] - 2026-10-10

### 🚀 Features

- Bumped base-ui to latest

### 🐛 Bug Fixes

- Bumped better-auth
## [0.10.5] - 2026-10-09

Released because its dependency `@rblocks/core` was updated.
## [0.10.4] - 2026-10-09

### 🐛 Bug Fixes

- Removed hover processing, bumped fumadocs-twoslash integration
## [0.10.3] - 2026-10-08

Released because its dependency `@rblocks/core` was updated.
## [0.10.2] - 2026-10-08

### 🐛 Bug Fixes

- Bumped react-intl, bumped twoslash, removed typescript 6
## [0.10.1] - 2026-10-08

### 🐛 Bug Fixes

- Fixed timing issues with canvas events between frames, bumped next.js to latest
## [0.10.0] - 2026-10-08

### 🚀 Features

- Added display name adjustments and avatar upload, minor bugfixes (firefox sidebar rendering), fixes #63
- Added user session list + revoke; uniformed UI, fixes #62
## [0.9.1] - 2026-10-06

Released because its dependency `@rblocks/backend` was updated.
## [0.9.0] - 2026-10-05

### 🚀 Features

- Added input lookup resolver support, aligned resolvers, cleanup (#169)
## [0.8.3] - 2026-10-04

### 🐛 Bug Fixes

- Added storage docs, adjusted deployment docs, bumped `rustfs` to stable

### ⚙️ Miscellaneous Tasks

- Bumped super-release
## [0.8.2] - 2026-10-04

Released because its dependency `@rblocks/backend` was updated.
## [0.8.1] - 2026-10-03

### 🐛 Bug Fixes

- Bumped `super-release` properly

### ⚙️ Miscellaneous Tasks

- Bumped packages
## [0.8.0] - 2026-10-03

### 🚀 Features

- Added screenshot tools for mcp apps and web-mcp, made `caption` optional and optionally hidden for overwrites

### 🐛 Bug Fixes

- Adjusted zod imports to be tree-shakable with turbopack
## [0.7.0] - 2026-10-02

### 🚀 Features

- Added generic support to sniff `zip` files/containers, added support for dot-lottie files, cleanup

### ⚙️ Miscellaneous Tasks

- Bumped fallow
## [0.6.0] - 2026-09-28

### 🚀 Features

- Editor shortcuts, tooltips, node clipboard and canvas reveal #70 #72 #73 #74 #75
- Added machine token client handling for mcp, closed audit gaps, cleanup
- Auto pick free ports on bootstrapping, use only required scopes

### 🐛 Bug Fixes

- Optimized, linting / fmt
## [0.5.1] - 2026-09-25

### 🐛 Bug Fixes

- Reworked tiptap, plugins, presence state and optimized performance; Unified dragging of asset nodes, fixed placement of asset nodes (#162)
## [0.5.0] - 2026-09-25

### 🚀 Features

- Removed implicit "homepage/index" slug, made all slugs configurable, added missing error message propagation, added duplicate documents/symbols etc. #65, #66, #67, #68

### 🐛 Bug Fixes

- Additional linting rules, bumped oxlint

### ⚙️ Miscellaneous Tasks

- Bumped fallow
## [0.4.1] - 2026-09-24
## [0.4.0] - 2026-09-22

### 🚀 Features

- Reworked asset resolvers, added watermark support, store only refs for assets, prepare for asset/link/$refs usage, cleanup
## [0.3.0] - 2026-09-17

### 🚀 Features

- Setup local idp (dex) fixtures examples, fixed role mapping, added missing passkey signup on invite, improved combobox, added dialog patterns, cleanup
## [0.2.1] - 2026-09-16
## [0.2.0] - 2026-09-15

### 🚀 Features

- Audit trail with unified timeline, admin UI, retention and MCP tool
- User management, identity providers, asset trash and destructive-action confirms (#151)

### ⚙️ Miscellaneous Tasks

- Bumped react to `^19.3`
## [0.1.3] - 2026-09-10
## [0.1.2] - 2026-09-09
## [0.1.1] - 2026-09-09

### 🐛 Bug Fixes

- Fixed double notification calls, remove unpublished variant notifications, bumped `react-jsonschema-form`, fixed `NumberField` behavior, see https://github.com/rjsf-team/react-jsonschema-form/issues/5241 (#39)
## [0.1.0] - 2026-09-07

### 🚀 Features

- Added `TRUSTED_PROXIES`, `AUTH_RATE_LIMIT` options; Disable `AUTH_RATE_LIMIT` by default for local dev within template. Use `client-ip` as fallback for rate-limiter, added `jwks-reset` command.
## [0.0.3] - 2026-09-07

### 🐛 Bug Fixes

- Make `create` bootstrapping idempotent (#37)
## [0.0.2] - 2026-09-07

### 🐛 Bug Fixes

- Added concrete next.js types for routes and layouts
## [0.0.1] - 2026-09-07
