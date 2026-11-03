# @rblocks/native-bridge

The bridge between rblocks pages and the native rblocks editor app: a versioned message protocol with its JSON Schema and golden fixtures, the web view transport both sides speak it over, and the native page that renders and edits documents for the app.

## Entry points

- `@rblocks/native-bridge/protocol`: the zod schemas of every message, the envelopes (`event`, `request`, `reply`, `error`), `message()` to build them, `readMessage()` to validate what arrives and `readReply()` / `readAck()` to validate answers. Depends on zod alone.
- `@rblocks/native-bridge`: the transport. `webkitTransport()` talks to the app through `webkit.messageHandlers.rblocks` and `window.__rblocks`, `createMemoryChannel()` connects two ends in process for tests, `createDispatcher()` answers incoming messages, `createBridgeClient()` sends them, and `createFrameScheduler()` coalesces measured state into one report per animation frame.
- `@rblocks/native-bridge/version`: `NATIVE_BRIDGE_VERSION` and `pageDescriptor()`, the protocol range, capabilities and presets of the native page, which `hello` and the site's discovery document announce. Safe to import on the server.
- `@rblocks/native-bridge/session`: `NativeBridge`, the page `@rblocks/next` mounts at `/rblocks/native`. It signs in with the session the app handed off, opens the document named by `?node=<treeRowId>` (optionally `&kind=document|symbol|template&variant=<variantId>`), shows it on the canvas surface and reports the other users in its room as `presence.users`. Like the web editor, it claims nothing as edited for selecting.
- `@rblocks/native-bridge/surfaces`: `BridgeSession`, which renders right away, says `hello` and holds its reports until native answers, with `Configured` holding back what needs native's `configure`, and `CanvasSurface`, which renders an already open `PageDocument` in the canvas frames, streams `frames.layout`, `overlay`, `selection.changed`, `outline.snapshot` and `document.status`, and answers the camera, selection, node, outline and history messages. Storybook and the app's hermetic demo use it over in-memory documents.
- `@rblocks/native-bridge/protocol.schema.json` and `@rblocks/native-bridge/protocol/fixtures/v<major>.<minor>/*.json`: the JSON Schema and one golden envelope per message, for the native side's contract tests.

## Versioning

`PROTOCOL_VERSION` is `{ major, minor }`, exchanged in `hello` and `configure`. A minor only adds message types, optional fields or enum values. Every object is strict, so a side uses an addition only once the peer announced a minor that has it; a type the peer does not know is answered `unknown_type`. On a different major the app opens documents read-only until the older side updates.

After changing a schema, run `pnpm protocol:generate` and commit the result; a spec fails while the committed artifacts drift. Fixtures of every earlier minor of the current major stay and must keep parsing.
