# Changelog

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
