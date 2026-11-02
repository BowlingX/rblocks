# @rblocks/native-bridge

The bridge between rblocks pages and the native rblocks editor app: a versioned message protocol with its JSON Schema and golden fixtures, and the web view transport both sides speak it over.

## Entry points

- `@rblocks/native-bridge/protocol`: the zod schemas of every message, the envelopes (`event`, `request`, `reply`, `error`), `message()` to build them, `readMessage()` to validate what arrives and `readReply()` / `readAck()` to validate answers. Depends on zod alone.
- `@rblocks/native-bridge`: the transport. `webkitTransport()` talks to the app through `webkit.messageHandlers.rblocks` and `window.__rblocks`, `createMemoryChannel()` connects two ends in process for tests, `createDispatcher()` answers incoming messages, `createBridgeClient()` sends them, and `createFrameScheduler()` coalesces measured state into one report per animation frame.
- `@rblocks/native-bridge/protocol.schema.json` and `@rblocks/native-bridge/protocol/fixtures/v<major>.<minor>/*.json`: the JSON Schema and one golden envelope per message, for the native side's contract tests.

## Versioning

`PROTOCOL_VERSION` is `{ major, minor }`, exchanged in `hello` and `configure`. A minor only adds message types, optional fields or enum values. Every object is strict, so a side uses an addition only once the peer announced a minor that has it; a type the peer does not know is answered `unknown_type`. On a different major the app opens documents read-only until the older side updates.

After changing a schema, run `pnpm protocol:generate` and commit the result; a spec fails while the committed artifacts drift. Fixtures of every earlier minor of the current major stay and must keep parsing.
