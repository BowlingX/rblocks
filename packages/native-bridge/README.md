# @rblocks/native-bridge

The bridge between rblocks pages and the native rblocks editor app: a versioned message protocol with its JSON Schema and golden fixtures, the web view transport both sides speak it over, and the native page that renders and edits documents for the app.

## Entry points

- `@rblocks/native-bridge/protocol`: the zod schemas of every message, the envelopes (`event`, `request`, `reply`, `error`), `message()` to build them, `readMessage()` to validate what arrives and `readReply()` / `readAck()` to validate answers. Depends on zod alone.
- `@rblocks/native-bridge`: the transport. `webkitTransport()` talks to the app through `webkit.messageHandlers.rblocks` and `window.__rblocks`, `createMemoryChannel()` connects two ends in process for tests, `createDispatcher()` answers incoming messages, `createBridgeClient()` sends them, and `createFrameScheduler()` coalesces measured state into one report per animation frame.
- `@rblocks/native-bridge/version`: `NATIVE_BRIDGE_VERSION` and `pageDescriptor()`, the protocol range, capabilities, presets and locales of the native page, which `hello` and the site's discovery document announce. Safe to import on the server.
- `@rblocks/native-bridge/session`: `NativeBridge`, the page `@rblocks/next` mounts at `/rblocks/native`. It signs in with the session the app handed off, opens the document named by `?node=<treeRowId>` (optionally `&kind=document|symbol|template&variant=<variantId>`) and shows it on the canvas surface, or with `&surface=richtext&target=<nodeId>&field=<fieldPath>` one of its richtext fields in the full screen editor. It reports the other users in its room as `presence.users` and, like a web editor user, publishes the native user's richtext caret while it claims nothing as edited for selecting. It renders in the locale and time zone of native's `configure`, never reading or saving the account's language. When the server refuses its session, it asks native with `session.renew` instead of showing the web's reload dialog, and retries what failed once after a renewal.
- `@rblocks/native-bridge/surfaces`: the surfaces of the native page. Each renders an already open `PageDocument` once native's `configure` arrived, which is how Storybook and the app's hermetic demo use them over in-memory documents.
  - `BridgeSession` renders right away, says `hello` and holds its reports until native answers.
  - `CanvasSurface` renders the document in the canvas frames. It streams `frames.layout`, `overlay`, `selection.changed`, `outline.snapshot` and `document.status`, and answers the camera, selection, node, outline, richtext, inspector and history messages. The overlay outlines what other users and their agents edit, a claimed richtext field in place of its node.
  - Richtext on the canvas: a double tap or double click edits the field under it in place with the word there selected, and so does `richtext.activate`. The overlay then shows the field and its selection, a mask takes touches and clicks outside the field, which end editing, and other users' carets show in the page. While no field is edited, the overlay hints at the editable field under the pointer, or with touch at every one in view. Fields without content cannot be edited in place, as in the web editor.
  - The inspector describes a node's form in the page's language, streams the props of the watched node, validates and writes edited props as undo steps and runs lookups through the `lookups` transport. It says `inspector.invalidated` when the language changes after it described a form.
  - `RichtextSurface` is the full screen editor: it edits one richtext field with the caret at its end, empty fields included, and answers the richtext and history messages.
- `@rblocks/native-bridge/protocol.schema.json` and `@rblocks/native-bridge/protocol/fixtures/v<major>.<minor>/*.json`: the JSON Schema and one golden envelope per message, for the native side's contract tests.

## Versioning

`PROTOCOL_VERSION` is `{ major, minor }`, exchanged in `hello` and `configure`. A minor only adds message types, optional fields or enum values. Every object is strict, so a side uses an addition only once the peer announced a minor that has it; a type the peer does not know is answered `unknown_type`. On a different major the app opens documents read-only until the older side updates.

After changing a schema, run `pnpm protocol:generate` and commit the result; a spec fails while the committed artifacts drift. Fixtures of every earlier minor of the current major stay and must keep parsing.
