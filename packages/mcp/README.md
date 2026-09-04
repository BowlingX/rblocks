# @rblocks/mcp

MCP server that exposes rblocks to AI agents: document CRUD and tree operations, richtext editing, assets, variants, and component-schema introspection, guarded by OAuth scopes.

## Install

The package is published privately under the `@rblocks` npm organization. Installing it needs an npm account with access to the scope, or a read-only granular access token in `~/.npmrc`.

```sh
pnpm add @rblocks/core @rblocks/mcp
```

Peer dependencies: `react` 19 and `@apollo/client` 4 (the same copy `@rblocks/core` uses).

## Entry points

- `@rblocks/mcp` (server only): `createMcpEndpoints` returns Web-standard `Request` handlers for the MCP endpoint, the OAuth protected-resource metadata and the MCP Apps verify route. Mount them from Node route handlers; the module pulls in `hono`, `ws` and `node:*`.
- `@rblocks/mcp/web` (browser): `WebMcpServer`, rendered as a child of the editor `Main`, plus the GraphQL documents the tools use.
- `@rblocks/mcp/app` (browser): `McpApp`, the MCP Apps preview page a host mounts at `/mcp-app`.

## Documentation

- MCP connectors and deployment: https://bowlingx.github.io/rblocks/docs/mcp-connectors
- Repository: https://github.com/BowlingX/rblocks (the reference host app is `packages/next-integration`)

## Preview app stories

`pnpm --filter @rblocks/mcp storybook` opens the preview app's stories, which drive the real app through the SDK's `AppBridge` on an in-memory transport (the `transport` prop of `McpApp`); `pnpm --filter @rblocks/mcp test` runs them headless next to the unit specs.
