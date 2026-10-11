# Changelog

## [0.13.2] - 2026-10-11

Released because its dependency `@rblocks/core` was updated.
## [0.13.1] - 2026-10-11

Released because its dependency `@rblocks/core` was updated.
## [0.13.0] - 2026-10-10

### 🚀 Features

- Bumped base-ui to latest

### 🐛 Bug Fixes

- Bumped better-auth
## [0.12.5] - 2026-10-09

Released because its dependency `@rblocks/core` was updated.
## [0.12.4] - 2026-10-09

### 🐛 Bug Fixes

- Removed hover processing, bumped fumadocs-twoslash integration
## [0.12.3] - 2026-10-08

Released because its dependency `@rblocks/core` was updated.
## [0.12.2] - 2026-10-08

### 🐛 Bug Fixes

- Bumped react-intl, bumped twoslash, removed typescript 6
## [0.12.1] - 2026-10-08

### 🐛 Bug Fixes

- Fixed timing issues with canvas events between frames, bumped next.js to latest
## [0.12.0] - 2026-10-08

### 🚀 Features

- Added display name adjustments and avatar upload, minor bugfixes (firefox sidebar rendering), fixes #63
- Added user session list + revoke; uniformed UI, fixes #62
- Added theme switcher, fixes #61
## [0.11.1] - 2026-10-06

### 🐛 Bug Fixes

- Handle missing homepage slug, refactored cache notifications / simplified logic; Added propper symbol cache invalidation. (#170)
## [0.11.0] - 2026-10-05

### 🚀 Features

- Added input lookup resolver support, aligned resolvers, cleanup (#169)

### ⚙️ Miscellaneous Tasks

- Bumped super-release
## [0.10.2] - 2026-10-04

### 🐛 Bug Fixes

- Simplified larger files & functions, removed unused code, fixed tree keyboard focus, fixed flaky tests

### ⚙️ Miscellaneous Tasks

- Bumped super-release
## [0.10.1] - 2026-10-03

### 🐛 Bug Fixes

- Bumped `super-release` properly

### ⚙️ Miscellaneous Tasks

- Bumped packages
## [0.10.0] - 2026-10-03

### 🚀 Features

- Added screenshot tools for mcp apps and web-mcp, made `caption` optional and optionally hidden for overwrites

### 🐛 Bug Fixes

- Adjusted zod imports to be tree-shakable with turbopack
## [0.9.0] - 2026-10-02

### 🚀 Features

- Added generic support to sniff `zip` files/containers, added support for dot-lottie files, cleanup

### 🐛 Bug Fixes

- Fixed initial oauth self registration scopes, made sidebars responsive, fixed negative canvas / rotations

### ⚙️ Miscellaneous Tasks

- Bumped fallow
- Cleanup
## [0.8.0] - 2026-09-28

### 🚀 Features

- Editor shortcuts, tooltips, node clipboard and canvas reveal #70 #72 #73 #74 #75
- Added missing stories for reauthentication, unified more dialogs / error messages, fixed theme colors, added scope extension
- Added e2e mcp tests
- Added machine token client handling for mcp, closed audit gaps, cleanup
- Auto pick free ports on bootstrapping, use only required scopes

### 🐛 Bug Fixes

- Optimized, linting / fmt
## [0.7.1] - 2026-09-25

### 🐛 Bug Fixes

- Reworked tiptap, plugins, presence state and optimized performance; Unified dragging of asset nodes, fixed placement of asset nodes (#162)
## [0.7.0] - 2026-09-25

### 🚀 Features

- Removed implicit "homepage/index" slug, made all slugs configurable, added missing error message propagation, added duplicate documents/symbols etc. #65, #66, #67, #68

### 🐛 Bug Fixes

- Additional linting rules, bumped oxlint

### ⚡ Performance

- Refactored tree / publish ops handling with large trees; reduced ws traffic / notifications;

### ⚙️ Miscellaneous Tasks

- Bumped fallow
## [0.6.0] - 2026-09-24

### 🚀 Features

- Added reference usage panel and confirmation alert (#94), reworked grid styles / panels / overflow / border behaviours, simplify queries, added usage MCP tool
## [0.5.0] - 2026-09-22

### 🚀 Features

- Reworked asset resolvers, added watermark support, store only refs for assets, prepare for asset/link/$refs usage, cleanup
## [0.4.0] - 2026-09-17

### 🚀 Features

- Setup local idp (dex) fixtures examples, fixed role mapping, added missing passkey signup on invite, improved combobox, added dialog patterns, cleanup
## [0.3.1] - 2026-09-16
## [0.3.0] - 2026-09-15

### 🚀 Features

- Audit trail with unified timeline, admin UI, retention and MCP tool
- User management, identity providers, asset trash and destructive-action confirms (#151)

### 🐛 Bug Fixes

- Fixed cleanup logic / stale tests

### ⚙️ Miscellaneous Tasks

- Bumped react to `^19.3`
- Refactored backend; reduced startup time, adjusted what modules are externalized, reduced core import impacts, fallow hygiene (#154)
## [0.2.2] - 2026-09-10

### 🐛 Bug Fixes

- Disable self registration by default (#149)
## [0.2.1] - 2026-09-09

### 🐛 Bug Fixes

- Fixed double notification calls, remove unpublished variant notifications, bumped `react-jsonschema-form`, fixed `NumberField` behavior, see https://github.com/rjsf-team/react-jsonschema-form/issues/5241 (#39)
## [0.2.0] - 2026-09-07

### 🚀 Features

- Added `TRUSTED_PROXIES`, `AUTH_RATE_LIMIT` options; Disable `AUTH_RATE_LIMIT` by default for local dev within template. Use `client-ip` as fallback for rate-limiter, added `jwks-reset` command.
## [0.1.1] - 2026-09-07

### 🐛 Bug Fixes

- Make `create` bootstrapping idempotent (#37)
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
- Added form example, add reading action state / api (#20), removed navigation blocking again
- Refactored preview / draft / live; Made current version more clear, added state transitions
- Setup preview frame, added unit to number-field
- Simplified mcp tools, added user agent for fetcher, added references info; refactoring
- Added image edit modal for assets, improved tiptap rendering
- Adjusted badge generation, removed return types where implicit returns are possible, cleanup, name adjustments, homepage handling / link moving
- Improved presence overlays, added a virtual room for demonstration purposes, added demo case within docs homepage
- Adjusted coverage handling
- Generate coverage badges
- Added support for service workers,  update tanstack table to v9 (#92)
- Use header/footer layouts with symbols (#89)
- Further variant adjustments
- Adjusted render pipeline and error handling; adjusted `user` role permissions
- MCP server optimizations and features
- Added mcp server, added oauth apps, some refactoring, a11y (#83)
- Added reauth dialog required for certain features (#82)
- Added action overlay controls and knobs, adjusted overlay styles
- Presence cursors, avatars, missing translations, i18n compilations (#80)
- Split css chunks; moved some inline css styles into modules; cleanup
- Examples, small fixes here and there (#77)
- Download files via node instead of ffmpeg
- Added healthcheck, added committed folder
- Setup basic cli
- Setup backend docker build (#69)
- Added asset field picker, cleanup, refactoring; Added slash commands within wysiwyg, added link assets, setup image proxy
- Asset gallery
- Added link field (#65)
- Added partial publishing wip
- Added datagrid component (#56)
- Setup app composition (#17)
- Cleanup docs
- Switched to full zod only validation, cleanup, adjustments
- Fixed some proxy gc/weakref issues, added fixture user, starting app layout/routing
- Bumped next.js, adjusted component preview
- Switch to oxc*
- Added example that uses `dist` builds
- Added color-picker component
- Add AI page builder with TanStack AI SDK
- Added array fields, fixed error state handling in forms, fixed `undefined` handling in array proxies
- Some more prototyping

### 🐛 Bug Fixes

- Made db tests more resilient (#90)
- Configure ip address headers, bump mcp to stable `2.0`
- Fixed symbol creation race condition
- Fixed a possible cases where we would load a phantom variant that does not exist (#71)
- Make pool sizes configurable
- Fixed styles, fixed missing instrumentation, removed turbo caching
- Fixed backend
- Bumped better-auth
- Fixed variant cache reorder, removed / cleanedup claude instructions / skills (#63)
- Fixed missing label/description for custom fields, unify
- Improve performance for large arrays further
- Support propper docs imports
- Fixed edge case with array reordering, added drop styles

### ⚡ Performance

- Inline-editor performance adjustments and bugfixes
- Fixed several performance issues regarding canvas, hittests, overlays, support video streaming (#73)

### ⚙️ Miscellaneous Tasks

- Renamed create command, adjusted preview
- Bumped vite, swc plugins
- Bumped pnpm
- Migration to MPL 2.0 license; adjusted incompatible dependencies (ffmpeg to mediainfo.js), added package license informations
- Additional cleanup jobs
- Added tailwind linting, cleanup unused package (#22)
- Bump dependencies
- Bumped nextjs
- Docs updates, fixed several bugs / optimizations
- Adjusted release age restrictions
- *(docs)* Updated readmes (#93)
- Bumped nextjs to latest, fixed flaky tests
- Bumped packages, adjusted includes
- Bumped packages, migrated msw stories
- Added css noop loader
- Added frontend docker build
- Bumped, fixed invalid args
- Bumped packages
- Updated schema
- Make tests more robust
- Make tests more robust
- Bumped packages
- Bumped packages
- Cleanup unused code
- Bumped oxlint/ofxmt, fixed errors, fixed test warnings
- Added login / layouts, moved hocuspocus logic, adjustments
- Cleanup
- Restructured richtext overlay, performance improvements
- Adjustments
- Adjustments
- Adjustments
- Moved configuration to root, qa
- Bumped packages
- Bumped typescript to v6
- Cleanup / added missing linting to demo, added defaults
- Bumped packages
- Removed biome, enabled all plugins
- Started migrating to oxlint
- Added performance panel
- Docs
- Added build
- Restructured repository
- Setup some temp example docs
- Setup turbopack, setup fumadocs, adjustments
- Bumped packages
- Adjustments
- Adjustments, resolve color
- Adjustments
- Bumped material-ui
- Switched to lucide-react icons
- Added image support, bugfixes, testing large documents
- Custom carret (safari issues)
- Cleanup
- Added tests
- Bugfixes
- Cleanup
- Fixed linting errors, switched to biome
- Radio segment adjustments
- Adjustments
- Adjustments
- Cleanup
- More stuff
- Tests
