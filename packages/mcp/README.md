# @rblocks/mcp

MCP server that exposes rblocks to AI agents: document CRUD and tree operations, richtext editing, assets, variants, and component-schema introspection, guarded by OAuth scopes.

## Install

New projects start with `pnpm create @rblocks my-site`; `@rblocks/next` depends on this package and mounts its endpoints, so apps rarely install it directly.

```sh
pnpm add @rblocks/mcp
```

Peer dependencies: `react` 19 and `@apollo/client` 4 (the same copy `@rblocks/core` uses).

## Entry points

- `@rblocks/mcp` (server only): `createMcpEndpoints` returns Web-standard `Request` handlers for the MCP endpoint, the OAuth protected-resource metadata and the MCP Apps verify route. With Next.js, `@rblocks/next` mounts them under `/api/rblocks`; elsewhere, mount them from Node route handlers.
- `@rblocks/mcp/web` (browser): `WebMcpServer`, rendered as a child of the editor `Main`, plus the GraphQL documents the tools use.
- `@rblocks/mcp/app` (browser): `McpApp`, the MCP Apps preview page; `@rblocks/next` serves it at `/rblocks/mcp-app`.

## Tracing

Tool calls and resource reads use the application's OpenTelemetry provider through `@rblocks/core/observability`. Next.js enables this through its existing `instrumentation.ts`; other Node hosts should initialize their SDK and HTTP/fetch instrumentation before serving MCP requests.

Spans follow the MCP conventions (`tools/call <tool>` and `resources/read`) and continue W3C context from `params._meta`, linking the active HTTP span when present. Without MCP metadata they inherit the current span or HTTP trace headers. Tool GraphQL requests remain children of the tool span and propagate to the backend through fetch instrumentation. Returned tool errors and thrown failures mark the operation as failed.

`RBLOCKS_TRACE_INPUTS` controls bounded, redacted argument capture. Tool results, auth context and bearer tokens are not captured. Listing and protocol negotiation remain covered by the host's HTTP instrumentation.

## Documentation

- MCP connectors and deployment: https://bowlingx.github.io/rblocks/docs/mcp-connectors
- Repository: https://github.com/BowlingX/rblocks (the demo app is `packages/next-integration`)

## Development

`pnpm --filter @rblocks/mcp storybook` opens the preview app's stories; `pnpm --filter @rblocks/mcp test` runs them headless next to the unit specs.
