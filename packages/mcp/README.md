# @rblocks/mcp

MCP server that exposes rblocks to AI agents: document CRUD and tree operations, richtext editing, assets, variants, and component-schema introspection — guarded by OAuth scopes.

Mounted by the host app (see [`packages/next-integration`](../next-integration), `/api/mcp`).

## Preview app

`@rblocks/mcp/app` is the MCP Apps preview page the host app mounts at `/mcp-app`. `pnpm --filter @rblocks/mcp storybook` opens its stories, which drive the real app through the SDK's `AppBridge` on an in-memory transport (the `transport` prop of `McpApp`); `pnpm --filter @rblocks/mcp test` runs them headless next to the unit specs.
