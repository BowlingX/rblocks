import {
  OFFLINE_ACCESS_SCOPE,
  SCOPE_BY_PERMISSION,
} from '@rblocks/core/auth-actions'

const CONTENT_READ_SCOPE = SCOPE_BY_PERMISSION.content_read
const ASSET_READ_SCOPE = SCOPE_BY_PERMISSION.asset_read

export const CONTENT_WRITE_SCOPE = SCOPE_BY_PERMISSION.content_write
export const ASSET_WRITE_SCOPE = SCOPE_BY_PERMISSION.asset_write
export const USER_MANAGE_SCOPE = SCOPE_BY_PERMISSION.user_manage
export const AUDIT_READ_SCOPE = SCOPE_BY_PERMISSION.audit_read

/** A scope a tool needs beyond `MCP_REQUIRED_SCOPES`. */
export type McpScope =
  | typeof CONTENT_WRITE_SCOPE
  | typeof ASSET_WRITE_SCOPE
  | typeof USER_MANAGE_SCOPE
  | typeof AUDIT_READ_SCOPE

/**
 * The endpoint gate (AND); a tool needing more steps up with a `403` challenge on
 * first call. Includes `asset:read` so an unreachable library shows at connect time.
 */
export const MCP_REQUIRED_SCOPES: readonly string[] = [
  CONTENT_READ_SCOPE,
  ASSET_READ_SCOPE,
]

/** `MCP_REQUIRED_SCOPES` plus the ones a deployment requires on top. */
export function endpointScopes(extra: readonly McpScope[] = []) {
  return [...new Set(MCP_REQUIRED_SCOPES).union(new Set(extra))]
}

/**
 * What a client is asked for up front, by the `401` challenge and `scopes_supported`.
 * Names `offline_access` since some clients (MCPJam) request exactly the challenged scope.
 */
export function initialScopes(required: readonly string[]) {
  return [...required, OFFLINE_ACCESS_SCOPE]
}

/** SEP-1046 extension: the server accepts client_credentials tokens from machine clients. */
export const CLIENT_CREDENTIALS_EXTENSION =
  'io.modelcontextprotocol/oauth-client-credentials'
