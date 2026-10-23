import type { OAuthResourceInput } from '@better-auth/oauth-provider'

import { config } from '../config.js'

// MCP clients audience-bind tokens to the MCP endpoint (RFC 8707); the MCP server
// exchanges them (RFC 8693) for AUTH_AUDIENCE, the only audience GraphQL accepts.
export const OAUTH_RESOURCES: OAuthResourceInput[] = [
  { identifier: config.AUTH_AUDIENCE, name: config.APP_NAME },
  ...config.MCP_RESOURCES.map((identifier) => ({
    identifier,
    name: identifier,
  })),
]

export const OAUTH_RESOURCE_IDENTIFIERS = OAUTH_RESOURCES.map(
  (resource) => resource.identifier,
)
