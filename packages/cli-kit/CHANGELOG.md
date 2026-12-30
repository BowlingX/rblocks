# Changelog

## [0.23.0] - 2026-12-30

### 🚀 Features

- *(core)* Rich text fields take tables, and blocks can be added beside others
## [0.22.1] - 2026-12-25

### 🐛 Bug Fixes

- *(deps)* Domutils 4.1.2 in the backend image, for CVE-2026-145164 and CVE-2026-145165
## [0.22.0] - 2026-12-23

### 🚀 Features

- *(create)* Let the native app on this Mac create and start sites

### 🚜 Refactor

- Split long functions and drop unused exports
## [0.21.0] - 2026-12-22

### 🚀 Features

- *(docs)* Add a changelog written from each release
- Check CSS module class names with the TypeScript content mapper
- *(next-integration)* Build the image with a deployment id and the Cloudflare SDK
- *(next)* Share revalidations and CDN purges between instances through Redis
- *(next)* Purge the CDN at start only while a release rolls out, when Redis tracks it
- *(next)* Tag cached pages for Cloudflare and purge them when tags revalidate
- *(create)* Add features to existing sites, pass the npm token as a secret mount

### 🐛 Bug Fixes

- Type-check and build on TypeScript 7.1
- Start background spans in traces of their own, outside the request that queued them

### 🚜 Refactor

- Move the cache and CDN modules that don't depend on Next.js into core

### 🧪 Testing

- Run a deployment e2e with two instances, two releases and a fake CDN on kind

### ⚙️ Miscellaneous Tasks

- Update fallow to 3.59 and save the health baseline per function
## [0.20.3] - 2026-12-18

### 🐛 Bug Fixes

- Run containers on Node 26.15.1 without npm and scan images with Trivy, bump dependencies, migrate to fumadocs 17

### 💼 Other

- Super-release 1.20.0 plans the release preview of a stacked pull request
## [0.20.2] - 2026-12-10

### 🐛 Bug Fixes

- *(next)* Support Next 16.5 and bump to 16.5.1

### ⚙️ Miscellaneous Tasks

- Define dependency versions once in a pnpm catalog
- Bump msw to 3.0.9 and drop the worker patch
- *(backend)* Bump hocuspocus to 4.10.0 and drop the awareness ownership workaround
- Update fallow to 3.44, keep branch functions under the size limit
- Bump @rjsf to 6.11.1, drop --native-app-client-id
- Bumped better-auth to latest
## [0.20.1] - 2026-11-15

### 🐛 Bug Fixes

- Create skill dirs by default, pass down `loading` to tree within lookups
## [0.20.0] - 2026-11-14

### 🚀 Features

- *(native-bridge)* Resolve colors for native color fields

### 🐛 Bug Fixes

- Require zod 4.6.7
- *(core)* Update Tiptap to 3.34 and y-tiptap to 3.3

### ⚙️ Miscellaneous Tasks

- Run fallow 3.42 until the action verifies 3.43 on glibc
- Lock actions in actions.lock and update fallow to 3.43
- Fixed lint errors, bumped react-doctor
## [0.19.1] - 2026-11-05

### 🐛 Bug Fixes

- *(core)* Join each room in a session of its own
- *(core)* Leave a room at once and rejoin it once the server closed it
## [0.19.0] - 2026-11-04

### 🚀 Features

- *(native-bridge)* Open native's routes in place in one page

### 💼 Other

- *(native-bridge)* Move lucide-react to dev dependencies
## [0.18.0] - 2026-11-03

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
## [0.17.2] - 2026-10-30

### 🐛 Bug Fixes

- Bumped `znv` and `super-release` to latest
## [0.17.1] - 2026-10-30

### 🐛 Bug Fixes

- Upgrade Hocuspocus to 4.8.0 and yjs to 13.6.33, and check health on PORT
## [0.17.0] - 2026-10-27

### 🚀 Features

- *(backend)* Share auth rate limits and trace collaboration over REDIS_URL

### ⚙️ Miscellaneous Tasks

- Run Valkey for the Redis tests
## [0.16.0] - 2026-10-27

### 🚀 Features

- *(backend)* Print CLI progress and errors as JSON log lines with RBLOCKS_CLI_LOG_FORMAT=json
## [0.15.0] - 2026-10-26

### 🚀 Features

- *(create)* Add a Railway deployment feature and commit new sites
## [0.14.2] - 2026-10-26

### 🐛 Bug Fixes

- Keep msw mocks working after the service worker restarts

### 🚜 Refactor

- *(core)* Generate the msw mocks over the client preset's typed documents

### ⚙️ Miscellaneous Tasks

- Update fallow to 3.36 and drop config entries that change nothing
- Update MCP SDK to 2.4, Storybook to 10.6.3, Vitest to 5.0.5 and msw to 3
## [0.14.1] - 2026-10-25

### 🐛 Bug Fixes

- *(collab)* Close the Yjs proxy, document lifecycle and awareness findings from #218

### ⚙️ Miscellaneous Tasks

- *(docs)* Publish storybook next to the docs on GitHub Pages (#254)
## [0.14.0] - 2026-10-19

### 🚀 Features

- Setup preview/draft rendering, #110, #111, #184, setup e2e tests #145

### 🐛 Bug Fixes

- #109, draft pages read their variant list with the page, date-fns stays out of the editor's first load, CI fallow and badge jobs use a full install

### 🚜 Refactor

- #109, preview starts with a same-origin POST, tokens are checked only at mint time and drafts are read with the app's content:read machine token

### ⚡ Performance

- Tracing loads and patches nothing unless traces have an exporter; observability review fixes
## [0.13.0] - 2026-10-18

### 🚀 Features

- Added collection publish/unpublishing, improved query performance (#237)
## [0.12.0] - 2026-10-18

### 🚀 Features

- Added collection publish/unpublishing, improved query performance (#237)
## [0.11.1] - 2026-10-17

### 🐛 Bug Fixes

- Restore re-homing, tree picker freshness and inspector follow-ups (#234)
- Deepsec follow-ups on the symbol trash stack (#198)

### ⚙️ Miscellaneous Tasks

- Large-site seed package (@rblocks/perf-seed) and paging fixes (#232)
- Bumped nextjs
## [0.11.0] - 2026-10-13

### 🚀 Features

- #119, localized collections (createCollections factory with extracted and compiled en/de catalogs, formatjs SWC ids with literal descriptions, intl:verify in qa), core field labels translated at render time (collectionQuery/collectionPick controls, collection labels resolved late, color preset names), two-line field labels and top labels for list controls, cached form schema conversion and lazy props form, Fields/Collections Storybook overview with query and pick stories, markdown tables in Storybook MDX, localization docs for collections
- #121, #123, referenced items in one query for GraphQL and find expand, shared item reference schema, 500-value in filters
- #121, #123, resolver deadlines, cache lifetime propagation, field projection and expand in the content API, backend item validation, grid references from the reference index
## [0.10.0] - 2026-10-10

### 🚀 Features

- Bumped base-ui to latest

### 🐛 Bug Fixes

- Bumped better-auth
## [0.9.3] - 2026-10-09

### 🐛 Bug Fixes

- Removed hover processing, bumped fumadocs-twoslash integration
## [0.9.2] - 2026-10-08

### 🐛 Bug Fixes

- Bumped react-intl, bumped twoslash, removed typescript 6
## [0.9.1] - 2026-10-08

### 🐛 Bug Fixes

- Fixed timing issues with canvas events between frames, bumped next.js to latest
## [0.9.0] - 2026-10-08

### 🚀 Features

- Added user session list + revoke; uniformed UI, fixes #62
## [0.8.0] - 2026-10-05

### 🚀 Features

- Added input lookup resolver support, aligned resolvers, cleanup (#169)

### ⚙️ Miscellaneous Tasks

- Bumped super-release
- Bumped super-release
## [0.7.1] - 2026-10-03

### 🐛 Bug Fixes

- Bumped `super-release` properly

### ⚙️ Miscellaneous Tasks

- Bumped packages
## [0.7.0] - 2026-10-03

### 🚀 Features

- Added screenshot tools for mcp apps and web-mcp, made `caption` optional and optionally hidden for overwrites
## [0.6.0] - 2026-10-02

### 🚀 Features

- Added generic support to sniff `zip` files/containers, added support for dot-lottie files, cleanup

### ⚙️ Miscellaneous Tasks

- Bumped fallow
## [0.5.0] - 2026-09-28

### 🚀 Features

- Editor shortcuts, tooltips, node clipboard and canvas reveal #70 #72 #73 #74 #75
- Added machine token client handling for mcp, closed audit gaps, cleanup

### 🐛 Bug Fixes

- Optimized, linting / fmt
## [0.4.2] - 2026-09-25

### 🐛 Bug Fixes

- Reworked tiptap, plugins, presence state and optimized performance; Unified dragging of asset nodes, fixed placement of asset nodes (#162)
## [0.4.1] - 2026-09-25

### 🐛 Bug Fixes

- Additional linting rules, bumped oxlint

### ⚙️ Miscellaneous Tasks

- Bumped fallow
## [0.4.0] - 2026-09-22

### 🚀 Features

- Reworked asset resolvers, added watermark support, store only refs for assets, prepare for asset/link/$refs usage, cleanup
## [0.3.0] - 2026-09-17

### 🚀 Features

- Setup local idp (dex) fixtures examples, fixed role mapping, added missing passkey signup on invite, improved combobox, added dialog patterns, cleanup

### ⚙️ Miscellaneous Tasks

- Bumped `super-release`
## [0.2.0] - 2026-09-15

### 🚀 Features

- Audit trail with unified timeline, admin UI, retention and MCP tool
- User management, identity providers, asset trash and destructive-action confirms (#151)

### ⚙️ Miscellaneous Tasks

- Bumped react to `^19.3`
## [0.1.1] - 2026-09-09

### 🐛 Bug Fixes

- Fixed double notification calls, remove unpublished variant notifications, bumped `react-jsonschema-form`, fixed `NumberField` behavior, see https://github.com/rjsf-team/react-jsonschema-form/issues/5241 (#39)
## [0.1.0] - 2026-09-07

### 🚀 Features

- Publish preparations, create-app / template and further adjustments, dependency updates

### ⚙️ Miscellaneous Tasks

- Renamed create command, adjusted preview
