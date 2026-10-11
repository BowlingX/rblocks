# Changelog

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
