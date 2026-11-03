# Changelog

## [0.3.1] - 2026-11-03

### 🐛 Bug Fixes

- *(native-bridge)* Keep the protocol at 1.0
## [0.3.0] - 2026-11-03

### 🚀 Features

- *(native-bridge)* Stream presence, outline and in-place editing only when announced
- *(native-bridge)* Order inspector values after native's updates
- *(native-bridge)* Post envelopes to native as JSON text, protocol 2.0
- *(native-bridge)* Report whether the edited selection is a caret and focused
- *(native-bridge)* Describe a component's form without a document
- *(native-bridge)* Export the native language and route params from surfaces

### 🐛 Bug Fixes

- *(native-bridge)* Keep the fit margin constant on screen
- *(native-bridge)* Keep canvas frames in the accessibility tree
- *(native-bridge)* Report frame rects at viewport size

### 💼 Other

- *(native-bridge)* Move lucide-react to dev dependencies

### ⚡ Performance

- *(native-bridge)* Listen to pointer events passively
## [0.2.0] - 2026-11-03

### 🚀 Features

- *(native-bridge)* Leave the canvas backdrop to native
- *(native-bridge)* Announce presence and the described locale
- *(native-bridge)* Announce richtext and inspector
- *(native-bridge)* Add the inspector
- *(native-bridge)* Add the full screen richtext surface
- *(native-bridge)* Edit richtext in place on the canvas
- *(native-bridge)* Native renews a session the server refused
- *(native-bridge)* Render in the language native configures
- *(native-bridge)* Locales, time zone and session renewal in the protocol
- *(native-bridge)* Presence on the canvas surface
- *(native-bridge)* Canvas surface on the native page
- *(native-bridge)* Canvas, selection, overlay, node commands and outline
- *(next)* Native page, discovery document and well-known rewrites
- *(native-bridge)* Bridge session and native page shell
- *(native-bridge)* Transport, dispatcher and frame scheduler
- *(native-bridge)* Generated protocol schema and fixtures
- *(native-bridge)* Protocol messages and envelope
- *(native-bridge)* Package skeleton

### 🐛 Bug Fixes

- *(native-bridge)* Ignore the double click a double tap emulates
- *(core)* Write nothing for a form change without a field path
- Reject bridge requests after a failed hello and settle failed renewals
- *(native-bridge)* Hit test symbols by the ydoc guid
- *(core)* Editing presence withdraws its claims on dispose

### 💼 Other

- Next apps take the formatjs plugin from the root
- Resolve the swc plugins from the root

### 🚜 Refactor

- *(native-bridge)* Drop the unused frame scheduler resend
- *(native-bridge)* Small simplifications
- *(native-bridge)* Reuse core richtext helpers
- *(native-bridge)* Mark remote edits like the web editor
- *(native-bridge)* Answer lookups through the core lookup client
- *(native-bridge)* Stream inspector values through core form sessions
- *(native-bridge)* Name fields by index path on the wire
- *(native-bridge)* Slim the surfaces entry and drop unused bits
- Drop checks and node commands from core
- Outline labels and icons from core
- *(native-bridge)* One page descriptor for hello and discovery
- Split provider props in one place
- *(native-bridge)* Report presence from the room, claim nothing

### ⚡ Performance

- *(native-bridge)* Share the hover hit test and frame reads
- *(native-bridge)* Sign in and connect before native answers hello
- *(native-bridge)* Zoom the dot grid without repainting it
- *(native-bridge)* Read frames only after their layout changed
- *(native-bridge)* Outline icons once, rendered lazily, labels on change
- *(native-bridge)* Pan the dot grid on the compositor
