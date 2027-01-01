# Changelog

## [0.40.2] - 2027-01-01

Released because its dependency `@rblocks/core` was updated.
## [0.40.1] - 2026-12-31

Released because its dependency `@rblocks/core` was updated.
## [0.40.0] - 2026-12-30

### 🚀 Features

- *(mcp)* Agents see a field's table colors and a full table to copy, and uneven tables are refused
- *(mcp)* Agents see which rich text fields take tables, and tables in others are refused
- *(core)* Rich text fields take tables, and blocks can be added beside others
## [0.39.1] - 2026-12-29

Released because its dependency `@rblocks/core` was updated.
## [0.39.0] - 2026-12-28

### 🚀 Features

- *(core)* Breakpoints on the canvas can be added, resized and removed

### 🚜 Refactor

- Exports nothing imports are private or gone
## [0.38.4] - 2026-12-27

Released because its dependency `@rblocks/core` was updated.
## [0.38.3] - 2026-12-27

Released because its dependency `@rblocks/core` was updated.
## [0.38.2] - 2026-12-26

Released because its dependency `@rblocks/core` was updated.
## [0.38.1] - 2026-12-26

Released because its dependency `@rblocks/core` was updated.
## [0.38.0] - 2026-12-25

### 🚀 Features

- *(backend)* Create pages, templates and symbols from a type or a template with properties

### 🐛 Bug Fixes

- *(deps)* Domutils 4.1.2 in the backend image, for CVE-2026-145164 and CVE-2026-145165

### 💼 Other

- Publish the npm packages publicly
## [0.37.0] - 2026-12-23

### 🚀 Features

- *(create)* Let the native app on this Mac create and start sites

### 📚 Documentation

- Point links to rblocks.dev
## [0.36.2] - 2026-12-22

### 🐛 Bug Fixes

- Close the security and performance findings of the release audit
## [0.36.1] - 2026-12-22

Released because its dependency `@rblocks/core` was updated.
## [0.36.0] - 2026-12-22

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
## [0.35.1] - 2026-12-18

### 🐛 Bug Fixes

- Run containers on Node 26.15.1 without npm and scan images with Trivy, bump dependencies, migrate to fumadocs 17
## [0.35.0] - 2026-12-15

### 🚀 Features

- *(backend)* CurrentUserImage answers the signed-in user's profile picture
## [0.34.0] - 2026-12-11

### 🚀 Features

- Delete permanently and empty trash for pages, symbols, templates and collections

### 💼 Other

- Super-release 1.20.0 plans the release preview of a stacked pull request
## [0.33.1] - 2026-12-10

### 🐛 Bug Fixes

- *(next)* Support Next 16.5 and bump to 16.5.1

### ⚙️ Miscellaneous Tasks

- Define dependency versions once in a pnpm catalog
- Bump msw to 3.0.9 and drop the worker patch
- *(backend)* Bump hocuspocus to 4.10.0 and drop the awareness ownership workaround
## [0.33.0] - 2026-12-05

### 🚀 Features

- *(backend)* Draft reads of a publishable collection filter by $status
## [0.32.0] - 2026-11-29

### 🚀 Features

- *(backend)* Relative moves for collection items
- *(backend)* Who last updated a collection item
- *(backend)* Announce publishable draft writes
- *(backend)* Announce site schema revisions

### 🚜 Refactor

- *(mcp)* Describe collections with the core index keys
## [0.31.0] - 2026-11-26

### 🚀 Features

- Tree node usages take several nodes
- Asset picker management, file replace with versions, trash purge

### 🐛 Bug Fixes

- A null pDanglingOnly counts as the default in tree node usages

### 📚 Documentation

- The asset download descriptions name access tokens
## [0.30.1] - 2026-11-22

Released because its dependency `@rblocks/core` was updated.
## [0.30.0] - 2026-11-21

### 🚀 Features

- *(mcp)* Refuse keys a tool input does not declare
- *(mcp)* Node reads, stale-edit guard, `__id` round trip, definite screenshot answers

### 🐛 Bug Fixes

- *(mcp)* Find_assets no longer claims a query matches folder names
- *(mcp)* Definite upload answers, tree order without keys, wider e2e spec
## [0.29.0] - 2026-11-19

### 🚀 Features

- Per-client session handoff and configurable native client

### ⚙️ Miscellaneous Tasks

- Update fallow to 3.44, keep branch functions under the size limit
- Bump @rjsf to 6.11.1, drop --native-app-client-id
- Bumped better-auth to latest
## [0.28.2] - 2026-11-15

### 🐛 Bug Fixes

- Create skill dirs by default, pass down `loading` to tree within lookups
## [0.28.1] - 2026-11-15

Released because its dependency `@rblocks/core` was updated.
## [0.28.0] - 2026-11-14

### 🚀 Features

- *(native-bridge)* Resolve colors for native color fields

### 🐛 Bug Fixes

- Require zod 4.6.7
- *(core)* Update Tiptap to 3.34 and y-tiptap to 3.3

### ⚙️ Miscellaneous Tasks

- Run fallow 3.42 until the action verifies 3.43 on glibc
- Lock actions in actions.lock and update fallow to 3.43
## [0.27.1] - 2026-11-13

Released because its dependency `@rblocks/core` was updated.
## [0.27.0] - 2026-11-11

### 🚀 Features

- *(core)* Slider widget for number fields, date bounds and intersections
## [0.26.5] - 2026-11-08

### 🐛 Bug Fixes

- *(backend)* Give a client's presence to its latest connection
- *(backend)* Give a client's presence to its latest connection
## [0.26.4] - 2026-11-07

Released because its dependency `@rblocks/core` was updated.
## [0.26.3] - 2026-11-05

Released because its dependency `@rblocks/core` was updated.
## [0.26.2] - 2026-11-05

### 🐛 Bug Fixes

- *(core)* Join each room in a session of its own
- *(core)* Leave a room at once and rejoin it once the server closed it
## [0.26.1] - 2026-11-04

Released because its dependency `@rblocks/core` was updated.
## [0.26.0] - 2026-11-04

### 🚀 Features

- *(native-bridge)* Open native's routes in place in one page
## [0.25.1] - 2026-11-03

Released because its dependency `@rblocks/core` was updated.
## [0.25.0] - 2026-11-03

### 🚀 Features

- *(native-bridge)* Edit richtext in place on the canvas
- *(native-bridge)* Canvas, selection, overlay, node commands and outline
- *(next)* Native page, discovery document and well-known rewrites
- *(native-bridge)* Bridge session and native page shell
- *(mcp)* Manage_tree places nodes through the relative move
- *(native-bridge)* Package skeleton

### 🐛 Bug Fixes

- *(backend)* Handoff sessions expire with their grant

### 💼 Other

- Next apps take the formatjs plugin from the root
- Resolve the swc plugins from the root

### 🚜 Refactor

- *(native-bridge)* Report presence from the room, claim nothing
- *(mcp)* Tree pivot names its position
- *(core)* CanvasFrame with frame registration in the frame module
- *(core)* Server-safe viewport entry with the editor frame list
## [0.24.2] - 2026-10-30

### 🐛 Bug Fixes

- Bumped `znv` and `super-release` to latest
## [0.24.1] - 2026-10-30

### 🐛 Bug Fixes

- Name a missing second factor at the token exchange and in MCP tools
- Answer refused GraphQL credentials with 401 and WWW-Authenticate challenges
- Upgrade Hocuspocus to 4.8.0 and yjs to 13.6.33, and check health on PORT
## [0.24.0] - 2026-10-27

### 🚀 Features

- *(mcp)* Share used proofs, nonces and screenshots between instances with createRedisStores
- *(backend)* Share auth rate limits and trace collaboration over REDIS_URL

### ⚙️ Miscellaneous Tasks

- Run Valkey for the Redis tests
## [0.23.1] - 2026-10-27

Released because its dependency `@rblocks/core` was updated.
## [0.23.0] - 2026-10-26

### 🚀 Features

- *(create)* Add a Railway deployment feature and commit new sites

### 🚜 Refactor

- Split the functions that grew past 60 lines
## [0.22.0] - 2026-10-26

### 🚀 Features

- *(mcp)* Keep collection tools listed and announce tool list changes
- *(core)* Render surface hooks, mirrored root classes and viewport height in canvas frames

### 🐛 Bug Fixes

- Keep msw mocks working after the service worker restarts
- Report token errors and rate limits, and keep token clients per process

### 🚜 Refactor

- *(core)* Generate the msw mocks over the client preset's typed documents

### ⚙️ Miscellaneous Tasks

- Update fallow to 3.36 and drop config entries that change nothing
- Update MCP SDK to 2.4, Storybook to 10.6.3, Vitest to 5.0.5 and msw to 3
## [0.21.1] - 2026-10-25

Released because its dependency `@rblocks/core` was updated.
## [0.21.0] - 2026-10-25

### 🚀 Features

- Added missing draft resolvers for documents and collections within mcp apps, fixed local `development` conditions within next configuration with custom resolver

### 🐛 Bug Fixes

- *(document)* Refuse writes on destroyed documents and create owned documents on commit
- *(collab)* Close the Yjs proxy, document lifecycle and awareness findings from #218

### 🚜 Refactor

- Finish the item tool and subject dialog consolidation and share small helpers
- Consolidate duplicated tool, dialog and grid code and split schema-utils
## [0.20.0] - 2026-10-24

### 🚀 Features

- Added loading skeletons for different routes and properly support DPoP

### ⚙️ Miscellaneous Tasks

- *(docs)* Publish storybook next to the docs on GitHub Pages (#254)
## [0.19.0] - 2026-10-20

### 🚀 Features

- #181 #180, MCP collection tools on patch, upsert and import upsert writes; #217 follow-ups; #223 streamed CSV export

### 🐛 Bug Fixes

- Read refusals list every problem, $ancestors honor fields, batch repeat checks in core; perf-seed write bench and read probes
- Batch unique value and sibling slug repeats refused per item; MCP scenario fixes for patch paths, meta references, preview wording, template copies and cancelled uploads
- #220, server-placed sibling order keys and tree sync gaps; MCP fixes from the collections exercise
## [0.18.0] - 2026-10-19

### 🚀 Features

- Setup preview/draft rendering, #110, #111, #184, setup e2e tests #145

### 🐛 Bug Fixes

- #109, draft pages read their variant list with the page, date-fns stays out of the editor's first load, CI fallow and badge jobs use a full install

### 🚜 Refactor

- #109, preview starts with a same-origin POST, tokens are checked only at mint time and drafts are read with the app's content:read machine token

### ⚡ Performance

- Tracing loads and patches nothing unless traces have an exporter; observability review fixes
## [0.17.0] - 2026-10-18

### 🚀 Features

- Added collection publish/unpublishing, improved query performance (#237)

### 🐛 Bug Fixes

- External data and union scope, schema guards, MCP edit checks (#221, #222, #216) (#238)
## [0.16.0] - 2026-10-18

### 🚀 Features

- Added collection publish/unpublishing, improved query performance (#237)
## [0.15.1] - 2026-10-17

Released because its dependency `@rblocks/core` was updated.
## [0.15.0] - 2026-10-17

### 🚀 Features

- Publish changes as history pointers, collection item history and item audits (#233)
- Authorized apps tab and immediate revocation of app access (#199)

### 🐛 Bug Fixes

- Restore re-homing, tree picker freshness and inspector follow-ups (#234)
- Smaller deepsec follow-ups (publish fingerprints, upload sizes, Yjs repairs) (#213)
- Deepsec follow-ups on the symbol trash stack (#198)

### ⚙️ Miscellaneous Tasks

- Large-site seed package (@rblocks/perf-seed) and paging fixes (#232)
- Bumped nextjs
## [0.14.0] - 2026-10-14

### 🚀 Features

- Announce draft meta changes of document variants through a documentMetaChanged subscription and refresh the editor's document lists on it and on applied publishes, so meta edits show in lists once saved
- Index document meta fields like collection fields, with index_field holding collection and document type fields, per-variant draft and live value rows kept by a trigger and the reindex, meta filters and sorts on documentItemsList for a single $type whose sorts walk the value index and whose selective values narrow the documents through it, a documentIndexChanged subscription expiring document listings after reindexes, and typed meta conditions and sort keys in the document client (#190)
- Announce variant window flips from keyed graphile-worker jobs scheduled in bulk per statement, report documentsChanged and live content paths in publish targets, tag document listings with documents, coalesce variant event revalidations, and read published pages in Next through content.documents with page-level tags for identifying reads, shared read helpers and page meta shaped through the documents read path (#188, #189, #135)
- Read pages like collection items through documentItemsList, documentItemsCount and documentItemsBatch, live or draft, each showing the variant its context picks, with folders left out, structural filters, tree, name and timestamp orders, cursor and offset pages and context-bound ancestors, typed per document type in createDocumentClient, sharing paging, batch, permission and count helpers with collections (#187)
- Resolve variants through one rule for live, draft and preview reads, taking a variant context of a date and pinned variants, with draft reads seeing every variant and no baseline fallback, expose Document.resolvedVariant and DocumentVariant.draftMetadata, seed new variants with the baseline draft content and meta, and show a no-variant state in the preview at dates without a matching variant (#113)
- Tag single-item collection reads by the items they found, expanded and sit below, name changed items in publish targets and collection notifications, and invalidate item tags on publishes, writes, reindexes and asset changes (#185)
- Collection queries filter by item timestamps and page by offset (#179), combine conditions with ne, notIn, exists, all, $or and $not through a shared owner-agnostic filter layer (#178), walk field-sorted pages in index order with conditions on the sort field pushed into the walk so broad filters stop early, and expand nested reference paths with per-entry fields over the wire (backend part of #177, #183)

### 🐛 Bug Fixes

- Review findings on the documents content API: tag document reads that use within on meta references with the referenced collection, type within on meta tree references, keep nested $or/$not $type from narrowing reads, accept a one-element $type in as a single type, default published to false on the batch fields, lock variants while indexing their meta and while flipping their window, queue window flips behind publishes, count injected conditions and check fixed orders, filters and index markers of documentQuery fields at startup, memoize the preview read and list live pages in the live preview of templates
- Name live tree items a publish moves in its targets, keep collection tags for within referrers and oversized item-tagged reads, reject empty list conditions, check filter limits before the sort pushdown, dedupe filter joins exactly, and type deep reference keys and always-present timestamps correctly (#177, #178, #185)

### 🚜 Refactor

- Simplify the documents content API and list fields: derive the select-all state from the rows present instead of pruning selections, share list field builders, order config, input checks and props shaping, share field value and list field SQL between collections and documents, split the documents reindex into search and meta parts locked per batch, evaluate value field lookups once per row, read collection lists like the preview, key list resolves on read values, refresh document lists per changed type and on collection trees they filter within, and share listing tags in Next

### ⚙️ Miscellaneous Tasks

- Remove comments that restate the code or its rationale across the content API work, and trim the remaining public API docs to one clause
## [0.13.0] - 2026-10-13

### 🚀 Features

- #119, localized collections (createCollections factory with extracted and compiled en/de catalogs, formatjs SWC ids with literal descriptions, intl:verify in qa), core field labels translated at render time (collectionQuery/collectionPick controls, collection labels resolved late, color preset names), two-line field labels and top labels for list controls, cached form schema conversion and lazy props form, Fields/Collections Storybook overview with query and pick stories, markdown tables in Storybook MDX, localization docs for collections
- #119, #123, tree picker for references into trees with status lines, lazy tree reads and maxItems, referencedBy reads with within, per-read fields and named collections, $notWithin filter, search vectors in a side table, order keys before insert, grid refresh buttons and optimistic tree reorder, segmented nav indicator, combobox maxItems and live labels, preview nested default slots, settings and admin tabs fill
- #119, stored tree paths with slugField, subtree deletes and restore re-homing, live paths at publish, $tree sort, $within/within/$slugPath filters, $ancestors expand, tree grid paging, trash nesting and restore location picker, collection query subtree switch, category route example, collection save events, collectionPick max enforced
- #119, #123, collectionQuery and collectionPick fields with the built-in collection resolver, component refetch with paging, one-statement collection batches, dot-path expand and resolve, tree collections with parentField, onDelete remove for references
- #123, self references by name, null filter on indexed fields, referencedItemsList nesting guard, empty value statistics
- #121, #123, referenced items in one query for GraphQL and find expand, shared item reference schema, 500-value in filters
- #121, #123, resolver deadlines, cache lifetime propagation, field projection and expand in the content API, backend item validation, grid references from the reference index
- #122, #123, collection trash with restore conflicts and permanent delete, blog section on pages, component list category gap
- #123, collection resolve and blog example, reference columns, page link warnings, narrower CMS refresh
- #123, collection item references, publish reference warnings, item usage checks, collection counts resolver
- #120, collection publishing and audit timeline, audit index and count performance
- #119, #120, field search and index markers, schema-derived index spec, collection storage

### 🐛 Bug Fixes

- #119, code review fixes for collections (write schema definer, order key validation, restore conflicts per item, slug path suggestions, live path depth cut, pending unpublish kept, sortable append lock, changed events without operations, trash path cycles, uncapped $slugPath), editor route lazy-loads richtext rendering and the collection resolver, next collections spec, production-mode health tracking with backend entry points, trimmed comments and docs
## [0.12.2] - 2026-10-11

Released because its dependency `@rblocks/core` was updated.
## [0.12.1] - 2026-10-11

Released because its dependency `@rblocks/core` was updated.
## [0.12.0] - 2026-10-10

### 🚀 Features

- Bumped base-ui to latest

### 🐛 Bug Fixes

- Bumped better-auth
## [0.11.5] - 2026-10-09

Released because its dependency `@rblocks/core` was updated.
## [0.11.4] - 2026-10-09

### 🐛 Bug Fixes

- Removed hover processing, bumped fumadocs-twoslash integration
## [0.11.3] - 2026-10-08

Released because its dependency `@rblocks/core` was updated.
## [0.11.2] - 2026-10-08

### 🐛 Bug Fixes

- Bumped react-intl, bumped twoslash, removed typescript 6
## [0.11.1] - 2026-10-08

### 🐛 Bug Fixes

- Fixed timing issues with canvas events between frames, bumped next.js to latest
## [0.11.0] - 2026-10-08

### 🚀 Features

- Added display name adjustments and avatar upload, minor bugfixes (firefox sidebar rendering), fixes #63
- Added user session list + revoke; uniformed UI, fixes #62
## [0.10.1] - 2026-10-06

### 🐛 Bug Fixes

- Handle missing homepage slug, refactored cache notifications / simplified logic; Added propper symbol cache invalidation. (#170)
## [0.10.0] - 2026-10-05

### 🚀 Features

- Added input lookup resolver support, aligned resolvers, cleanup (#169)

### ⚙️ Miscellaneous Tasks

- Bumped super-release
## [0.9.2] - 2026-10-04

### 🐛 Bug Fixes

- Simplified larger files & functions, removed unused code, fixed tree keyboard focus, fixed flaky tests

### ⚙️ Miscellaneous Tasks

- Bumped super-release
## [0.9.1] - 2026-10-03

### 🐛 Bug Fixes

- Bumped `super-release` properly

### ⚙️ Miscellaneous Tasks

- Bumped packages
## [0.9.0] - 2026-10-03

### 🚀 Features

- Added screenshot tools for mcp apps and web-mcp, made `caption` optional and optionally hidden for overwrites

### 🐛 Bug Fixes

- Adjusted zod imports to be tree-shakable with turbopack
## [0.8.0] - 2026-10-02

### 🚀 Features

- Added generic support to sniff `zip` files/containers, added support for dot-lottie files, cleanup

### ⚙️ Miscellaneous Tasks

- Bumped fallow
## [0.7.0] - 2026-09-28

### 🚀 Features

- Editor shortcuts, tooltips, node clipboard and canvas reveal #70 #72 #73 #74 #75
- Added missing stories for reauthentication, unified more dialogs / error messages, fixed theme colors, added scope extension
- Added e2e mcp tests
- Added machine token client handling for mcp, closed audit gaps, cleanup

### 🐛 Bug Fixes

- Optimized, linting / fmt
## [0.6.1] - 2026-09-25

### 🐛 Bug Fixes

- Reworked tiptap, plugins, presence state and optimized performance; Unified dragging of asset nodes, fixed placement of asset nodes (#162)
## [0.6.0] - 2026-09-25

### 🚀 Features

- Removed implicit "homepage/index" slug, made all slugs configurable, added missing error message propagation, added duplicate documents/symbols etc. #65, #66, #67, #68

### 🐛 Bug Fixes

- Additional linting rules, bumped oxlint

### ⚡ Performance

- Refactored tree / publish ops handling with large trees; reduced ws traffic / notifications;

### ⚙️ Miscellaneous Tasks

- Bumped fallow
## [0.5.0] - 2026-09-24

### 🚀 Features

- Added reference usage panel and confirmation alert (#94), reworked grid styles / panels / overflow / border behaviours, simplify queries, added usage MCP tool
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
## [0.1.2] - 2026-09-10
## [0.1.1] - 2026-09-09

### 🐛 Bug Fixes

- Fixed double notification calls, remove unpublished variant notifications, bumped `react-jsonschema-form`, fixed `NumberField` behavior, see https://github.com/rjsf-team/react-jsonschema-form/issues/5241 (#39)
## [0.1.0] - 2026-09-07

### 🚀 Features

- Publish preparations, create-app / template and further adjustments, dependency updates
- Adjusted hmr, add support for reloading envs; package backend as single bundle
- Localized errors, error chroma adjustments (#29)
- Added refresh content for mcp apps; cleanup
- Adjusted resize handling, ignore maxHeight setting for now, added https dev mode
- Migrate to better-auth 1.7
- Added storybook to mcp; migrated some tests; additional test coverage, adjusted iframe height calculations
- Added mcp apps / document / component previews (#24)
- Added basic webmcp server implementation, refactoring, cleanup (#23)
- Added form example, add reading action state / api (#20), removed navigation blocking again
- Setup preview frame, added unit to number-field
- Add restrictions for document allowedTypes and symbol adjustments (#16)
- Simplified mcp tools, added user agent for fetcher, added references info; refactoring
- Added image edit modal for assets, improved tiptap rendering
- Adjusted badge generation, removed return types where implicit returns are possible, cleanup, name adjustments, homepage handling / link moving
- Improved presence overlays, added a virtual room for demonstration purposes, added demo case within docs homepage
- Adjusted coverage handling
- Generate coverage badges
- Added support for service workers,  update tanstack table to v9 (#92)
- Further variant adjustments
- Added missing output schemes, enhanced types, simplifications
- MCP server optimizations and features
- Added mcp server, added oauth apps, some refactoring, a11y (#83)

### 🐛 Bug Fixes

- Cleanup unecessary comparators (#30)
- Adjusted height calculation
- D&d pick next candidate, editor leaking into components, bundle size monitor (#14)
- Made db tests more resilient (#90)
- Configure ip address headers, bump mcp to stable `2.0`

### ⚙️ Miscellaneous Tasks

- Renamed create command, adjusted preview
- Bumped vite, swc plugins
- Bumped pnpm
- Migration to MPL 2.0 license; adjusted incompatible dependencies (ffmpeg to mediainfo.js), added package license informations
- Added tailwind linting, cleanup unused package (#22)
- Bump dependencies
- Bumped nextjs
- Adjusted examples
- Docs updates, fixed several bugs / optimizations
- Adjusted release age restrictions
- *(docs)* Updated readmes (#93)
- Bumped nextjs to latest, fixed flaky tests
- Bumped packages, adjusted includes
