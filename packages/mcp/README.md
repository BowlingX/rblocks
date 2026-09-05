# @rblocks/mcp

MCP server that exposes rblocks to AI agents: document CRUD and tree operations, richtext editing, assets, variants, and component-schema introspection, guarded by OAuth scopes.

## Install

New projects start with `npx @rblocks/create-app my-site`; `@rblocks/next` depends on this package and mounts its endpoints, so apps rarely install it directly.

```sh
pnpm add @rblocks/mcp
```

Peer dependencies: `react` 19 and `@apollo/client` 4 (the same copy `@rblocks/core` uses).

## Entry points

- `@rblocks/mcp` (server only): `createMcpEndpoints` returns Web-standard `Request` handlers for the MCP endpoint, the OAuth protected-resource metadata and the MCP Apps verify route. With Next.js, `@rblocks/next` mounts them under `/api/rblocks`; elsewhere, mount them from Node route handlers. The module pulls in `hono`, `ws` and `node:*`.
- `@rblocks/mcp/web` (browser): `WebMcpServer`, rendered as a child of the editor `Main`, plus the GraphQL documents the tools use.
- `@rblocks/mcp/app` (browser): `McpApp`, the MCP Apps preview page; `@rblocks/next` serves it at `/rblocks/mcp-app`.

## Documentation

- MCP connectors and deployment: https://bowlingx.github.io/rblocks/docs/mcp-connectors
- Repository: https://github.com/BowlingX/rblocks (the demo app is `packages/next-integration`)

## Preview app stories

`pnpm --filter @rblocks/mcp storybook` opens the preview app's stories, which drive the real app through the SDK's `AppBridge` on an in-memory transport (the `transport` prop of `McpApp`); `pnpm --filter @rblocks/mcp test` runs them headless next to the unit specs.
