# Changelog

## [0.14.0] - 2026-10-13

### 🚀 Features

- Area switch highlights the target on click (optimistic area tied to the navigation transition, slide starts within a frame), modifier clicks keep native link behaviour via a shared isPlainClick util
- Editor remembers each document's view (camera, selection and outline expansion restored when a document opens again, kept per document id for the session), canvas getTransform, outline shows the tree skeleton while its document loads
- Shell keeps its state across the CMS and preview (side panels and the topbar menubar/area switch hidden with Activity instead of unmounted), left panel follows only real changes of the workspace kind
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
- #122, CMS view for collections, data grid row reorder, editor subscriber recovery
- #121, typed content API for collections, streaming CSV import and export
- #120, collection publishing and audit timeline, audit index and count performance
- #119, #120, field search and index markers, schema-derived index spec, collection storage

### 🐛 Bug Fixes

- Segment indicator slides with a compositor transform animation (no stutter while the canvas mounts), only when the active segment changes, area switch moves its highlight in the route's commit
- Shell no longer remounts when a document opens or closes (document providers stay mounted with a nullable document, own Hocuspocus room lifecycle, shared deferred destroy), area switch animates and returns to the last view, sync status shows no document after leaving, symbol fallback skipped without a symbol stack
- #119, code review fixes for collections (write schema definer, order key validation, restore conflicts per item, slug path suggestions, live path depth cut, pending unpublish kept, sortable append lock, changed events without operations, trash path cycles, uncapped $slugPath), editor route lazy-loads richtext rendering and the collection resolver, next collections spec, production-mode health tracking with backend entry points, trimmed comments and docs
- Small layout fix, missing schema

### 🚜 Refactor

- #119, health refactor of long and complex functions into hooks, subcomponents and module helpers (production health 88.8 to 91.9, functions over 60 lines 252 to 150, no complexity findings outside tests), shared admin grid row actions, field clear button, restore grid dialog, frame queue and pointer capture utils, story fixture dedup, static richtext loaded through a # specifier for the dev server

### ⚙️ Miscellaneous Tasks

- Fixed flaky tests
- Move `labelPosition` back to top by default
## [0.13.0] - 2026-10-11

### 🚀 Features

- #80, extended context menu, #81, added + button for node actions
- #82, adjusted groups, added keyboard shortcut for opening, added controlled component-add, adjusted empty state handling
- #82, added group support for component preview popover

### 🐛 Bug Fixes

- #84, read metadata from schema

### ⚙️ Miscellaneous Tasks

- Cleanup
- Simplify, cleanup
- Simplify, cleanup
## [0.12.1] - 2026-10-11

### 🐛 Bug Fixes

- Adjusted tooltip positions
## [0.12.0] - 2026-10-10

### 🚀 Features

- Improved keyboard support for tree select
- Bumped base-ui to latest

### 🐛 Bug Fixes

- Adjusted selected node layout, adjusted keyboard functionality/navigation, adjusted focus states, simplifications
- Bumped better-auth

### ⚙️ Miscellaneous Tasks

- Wording
## [0.11.5] - 2026-10-09

### 🐛 Bug Fixes

- Added missing css import, reduced public css export to single entry
## [0.11.4] - 2026-10-09

### 🐛 Bug Fixes

- Removed hover processing, bumped fumadocs-twoslash integration
## [0.11.3] - 2026-10-08

### 🐛 Bug Fixes

- Added skeleton for settings modal, smaller layout tweaks, adjusted status indicator (#173)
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
- Added theme switcher, fixes #61

### 🐛 Bug Fixes

- Fixed flaky test

### ⚙️ Miscellaneous Tasks

- Added uploading state
- Refactoring
## [0.10.1] - 2026-10-06

### 🐛 Bug Fixes

- Handle missing homepage slug, refactored cache notifications / simplified logic; Added propper symbol cache invalidation. (#170)
- Match presets and max screen width properly, disable unreachable presets
## [0.10.0] - 2026-10-05

### 🚀 Features

- Added input lookup resolver support, aligned resolvers, cleanup (#169)

### 🐛 Bug Fixes

- Make `searchPrompt` customizable, fixed clickable area, docs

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

### 🐛 Bug Fixes

- Fixed tab's missing overflow; added scroll fade to tabs, unified scroll fades (+ added safari support); fixed tab shrinking
- Fixed d+d for component previews in safari
- Fixed initial oauth self registration scopes, made sidebars responsive, fixed negative canvas / rotations

### ⚙️ Miscellaneous Tasks

- Bumped fallow
- Cleanup
## [0.7.0] - 2026-09-28

### 🚀 Features

- Editor shortcuts, tooltips, node clipboard and canvas reveal #70 #72 #73 #74 #75
- Added missing stories for reauthentication, unified more dialogs / error messages, fixed theme colors, added scope extension
- Added e2e mcp tests
- Added machine token client handling for mcp, closed audit gaps, cleanup

### 🐛 Bug Fixes

- Fixed missing lazy array items
- Make the logged in view lazy, fixed flaky tests
- Adjusted cache read
- Optimized, linting / fmt

### ⚙️ Miscellaneous Tasks

- Fixed complex selectors
- Ignore complex selectors
- Added files
## [0.6.1] - 2026-09-25

### 🐛 Bug Fixes

- Reworked tiptap, plugins, presence state and optimized performance; Unified dragging of asset nodes, fixed placement of asset nodes (#162)
- Fix slow trackpad zoom when in energy saving mode / low fps rendering; Adjusted mouse wheel speed for gestures
## [0.6.0] - 2026-09-25

### 🚀 Features

- Removed implicit "homepage/index" slug, made all slugs configurable, added missing error message propagation, added duplicate documents/symbols etc. #65, #66, #67, #68

### 🐛 Bug Fixes

- Additional linting rules, bumped oxlint

### ⚡ Performance

- Refactored tree / publish ops handling with large trees; reduced ws traffic / notifications;

### ⚙️ Miscellaneous Tasks

- Added missing files
- Style adjustments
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

### 🐛 Bug Fixes

- Cleanup data-grid, aligned grid width's, fixed rerender on resizing columns, adjusted link popover collision handling

### ⚙️ Miscellaneous Tasks

- Bumped `super-release`
## [0.2.0] - 2026-09-15

### 🚀 Features

- Audit trail with unified timeline, admin UI, retention and MCP tool
- User management, identity providers, asset trash and destructive-action confirms (#151)

### 🐛 Bug Fixes

- Adjusted public api surface

### ⚙️ Miscellaneous Tasks

- Bumped react to `^19.3`
- Refactored backend; reduced startup time, adjusted what modules are externalized, reduced core import impacts, fallow hygiene (#154)
## [0.1.2] - 2026-09-10

### 🐛 Bug Fixes

- #71, switch tab on node selection (#150)
## [0.1.1] - 2026-09-09

### 🐛 Bug Fixes

- Fixed double notification calls, remove unpublished variant notifications, bumped `react-jsonschema-form`, fixed `NumberField` behavior, see https://github.com/rjsf-team/react-jsonschema-form/issues/5241 (#39)
## [0.1.0] - 2026-09-07

### 🚀 Features

- Publish preparations, create-app / template and further adjustments, dependency updates
- Adjusted hmr, add support for reloading envs; package backend as single bundle
- Added refresh content for mcp apps; cleanup
- Adjusted resize handling, ignore maxHeight setting for now, added https dev mode
- Migrate to better-auth 1.7
- Added storybook to mcp; migrated some tests; additional test coverage, adjusted iframe height calculations
- Added mcp apps / document / component previews (#24)
- Added basic webmcp server implementation, refactoring, cleanup (#23)
- Simplified asset dialog; added thumbhash preloaders (#21)
- Added form example, add reading action state / api (#20), removed navigation blocking again
- Refactored preview / draft / live; Made current version more clear, added state transitions
- New testimonials example, adjusted client renderer to fetch only (#18)
- Setup preview frame, added unit to number-field
- Add restrictions for document allowedTypes and symbol adjustments (#16)
- Forward gesture events for overlays, cleanup, refactoring
- Make focal points useful, added more examples (#13)
- Simplified mcp tools, added user agent for fetcher, added references info; refactoring
- Added image edit modal for assets, improved tiptap rendering
- Adjusted badge generation, removed return types where implicit returns are possible, cleanup, name adjustments, homepage handling / link moving
- Improved presence overlays, added a virtual room for demonstration purposes, added demo case within docs homepage
- Adjusted coverage handling
- Generate coverage badges
- Added support for service workers,  update tanstack table to v9 (#92)
- Use header/footer layouts with symbols (#89)
- Further variant adjustments
- Compress thumbhash
- Adjusted render pipeline and error handling; adjusted `user` role permissions
- MCP server optimizations and features
- Added mcp server, added oauth apps, some refactoring, a11y (#83)
- Added reauth dialog required for certain features (#82)
- Added action overlay controls and knobs, adjusted overlay styles
- Presence cursors, avatars, missing translations, i18n compilations (#80)
- Split css chunks; moved some inline css styles into modules; cleanup
- Examples, small fixes here and there (#77)
- Setup backend docker build (#69)
- Added asset field picker, cleanup, refactoring; Added slash commands within wysiwyg, added link assets, setup image proxy
- Asset gallery
- Added link field (#65)
- Added partial publishing wip
- Added datagrid component (#56)
- Setup app composition (#17)
- Cleanup docs
- More docs, restrict richtext schemas
- Switched to full zod only validation, cleanup, adjustments
- Use props cache as well for our form, memoize array components
- Virtualize array items
- Implement cache for props / external data updates; cleanup
- Fixed some proxy gc/weakref issues, added fixture user, starting app layout/routing
- Handle defaults for emptyValue in uiSchema
- Bumped next.js, adjusted component preview
- Adjusted default handling, cleanup
- Switch to oxc*
- Move title and description as part of the json schema
- Add custom controls
- Added combobox to widgets
- Style adjustments, final care, added groups to select
- Added combobox (wip)
- Setup unions
- Setup unions
- Add clearable select
- Added example that uses `dist` builds

### 🐛 Bug Fixes

- Cleanup unecessary comparators (#30)
- Removed sandbox
- D&d pick next candidate, editor leaking into components, bundle size monitor (#14)
- Fixed missing external id; fixed stale d&d for virtualized items (#11)
- Fixed exit transitions for multiplayer layers (#5)
- Made db tests more resilient (#90)
- Removed trailing node extension
- Fixed stale `ytree` array observer for batched transaction
- Adjusted styles
- Configure ip address headers, bump mcp to stable `2.0`
- Fixed symbol creation race condition
- Canvas froze after tree nodes were deleted and re-added (dead observers)
- Fixed race condition
- Fixed a possible cases where we would load a phantom variant that does not exist (#71)
- Fixed css / order issues
- Sync symbol table document wide (#70)
- Fixed styles, fixed missing instrumentation, removed turbo caching
- Removed hardcoded urls
- Fixed backend
- Bumped better-auth
- Fixed variant cache reorder, removed / cleanedup claude instructions / skills (#63)
- Fixed tab order issue
- Make sure undo manager is bound to the current document in view
- Fixed missing label/description for custom fields, unify
- Focus ring adjustments
- Fixed union branch focus and navigation issues
- Fixed missing labels for arrays/unions, adjusted docs
- Fixed array reorder / object with undefined
- Improve performance for large arrays further
- Adjusted toolbar types / groups
- Render richtext nodes with readonly editors
- Fixed rich-text overlay's showing some times if they should not
- Fixed union for external fields
- Fixed type
- Fixed types
- Fixed tests, cleanup
- Fixed union switch, added tests
- Added missing display labels, cleanup move handling
- Panel adjustments / fixed double border lines in some situations
- Fixed width calculation for text overlay
- Fixed a11y for radio-segment-buttons
- Improved icon styling by default
- Simplify
- Fixed unions
- Fixed optional in docs, fixed console.log, fixed html hierarchy
- Fixed rendering issues
- Fixed sever issues with external/custom controls, refactored schema for external
- Adjusted controlled mode for radio segment
- Fixed tests and labels
- Error handling for union
- Fixed boolean fields to initialize with `false`
- Discriminative union labels
- Moved fields
- Support propper docs imports

### ⚡ Performance

- Inline-editor performance adjustments and bugfixes
- Adjust canvas rendering
- Fixed several performance issues regarding canvas, hittests, overlays, support video streaming (#73)
- Fixed array copy/delete ops / identity churn (#72)

### ⚙️ Miscellaneous Tasks

- Renamed create command, adjusted preview
- Bumped vite, swc plugins
- Bumped pnpm
- Migration to MPL 2.0 license; adjusted incompatible dependencies (ffmpeg to mediainfo.js), added package license informations
- Added tailwind linting, cleanup unused package (#22)
- Bump dependencies
- Bumped nextjs
- Keep thumbhash background
- Cleanup unused classes
- Docs updates, fixed several bugs / optimizations
- Adjusted release age restrictions
- *(docs)* Updated readmes (#93)
- Adjusted text
- Bumped nextjs to latest, fixed flaky tests
- Bumped packages, adjusted includes
- Bumped packages, migrated msw stories
- Deduplicated styles (#76)
- Bumped, fixed invalid args
- Bumped packages
- Make tests more robust
- Bumped packages
- Bumped packages
- Refactor / simplify / unify (#55)
- Cleanup
- Cleanup unused code
- Fixed build
- Use subpaths for color picker components
- Cleanup
- Bumped oxlint/ofxmt, fixed errors, fixed test warnings
- Cleanup unused code
- Added login / layouts, moved hocuspocus logic, adjustments
- Cleanup
- Restructured richtext overlay, performance improvements
- Formatting
- Perf
- Further perf optimizations, bugfixes
- Added tests for gc, avoid full serialization to json
- Enable clone
- Cleanup
- Adjustments
- Adjustments
- Adjustments
- Adjustments
- Some qa
- Moved configuration to root, qa
- Bumped packages
- Cleanup, adjusted imports, added more strict ts rules
- Bumped typescript to v6
- Cleanup / added missing linting to demo, added defaults
- Types
- Adjusted types / docs
- Adjusted types / docs
- Adjusted types / docs
- Docs / fixes
- Adjustments
- Cleanup, adjusted popover
- Cleanup
- Split components
- Added component list, generics
- Docs
- Docs, formatting
- Adjusted `undefined` handling
- Adjustments
- Bumped packages
- Adjusted custom field types
- Adjusted docs
- Refactored stories
- Removed biome, enabled all plugins
- Started migrating to oxlint
- Added support for boolean discriminators
- Fixed anyOf
- Refactored interface
- Cleanup
- Snapshot, multi
- Adjusted preview field
- Docs
- Style adjustments
- Adjustments
- Adjustments
- Use input schema
- Added performance panel
- Minor optimizations
- Added missing files
- Adjustments
- Bugfixes
- Snapshot
- Reworked structure
- Docs, removed unused features
- Docs
- Adjustments
- Adjustments
- Added build
- Removed unnecessary resolver
- Restructured repository
