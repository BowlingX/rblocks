import type { OAuthResourceInput } from '@better-auth/oauth-provider'

import { config } from '../config.js'

// MCP clients audience-bind tokens to the MCP endpoint (RFC 8707), so GraphQL
// must accept that audience too. Safe only while MCP ships in this deployment;
// separate hosting would need an RFC 8693 exchange instead.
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
