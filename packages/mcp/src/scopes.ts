import {
  OFFLINE_ACCESS_SCOPE,
  scopeForPermission,
} from '@rblocks/core/auth-actions'

const CONTENT_READ_SCOPE = scopeForPermission('content_read')
const ASSET_READ_SCOPE = scopeForPermission('asset_read')

export const CONTENT_WRITE_SCOPE = scopeForPermission('content_write')
export const ASSET_WRITE_SCOPE = scopeForPermission('asset_write')
export const USER_MANAGE_SCOPE = scopeForPermission('user_manage')
export const AUDIT_READ_SCOPE = scopeForPermission('audit_read')

/**
 * The endpoint gate (AND). Read scopes only, so a token without the write ones still connects;
 * `asset:read` up front so an unreachable library shows at connect time, not on first `find_assets`.
 */
export const MCP_REQUIRED_SCOPES: readonly string[] = [
  CONTENT_READ_SCOPE,
  ASSET_READ_SCOPE,
]

/**
 * Advertised by the protected-resource document and the `401` challenge; clients copy it verbatim.
 * Write scopes missing here means agents connect read-only; `offline_access` missing means no refresh token.
 */
export const MCP_SUPPORTED_SCOPES: readonly string[] = [
  CONTENT_READ_SCOPE,
  CONTENT_WRITE_SCOPE,
  ASSET_READ_SCOPE,
  ASSET_WRITE_SCOPE,
  USER_MANAGE_SCOPE,
  AUDIT_READ_SCOPE,
  OFFLINE_ACCESS_SCOPE,
]
