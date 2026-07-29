import {
  OFFLINE_ACCESS_SCOPE,
  scopeForPermission,
} from '@rblocks/core/auth-actions'

const CONTENT_READ_SCOPE = scopeForPermission('content_read')
const ASSET_READ_SCOPE = scopeForPermission('asset_read')

/** Exported for the per-tool write gates in server.ts. */
export const CONTENT_WRITE_SCOPE = scopeForPermission('content_write')
export const ASSET_WRITE_SCOPE = scopeForPermission('asset_write')

/**
 * The endpoint gate, AND-semantics. The read scopes alone, so a token without
 * the write ones still connects and is served the read tools rather than being
 * refused outright; write is enforced per tool instead. `asset:read` is demanded
 * up front rather than per tool so an agent learns at connect time that the
 * library is unreachable, instead of on its first `find_assets` call.
 */
export const MCP_REQUIRED_SCOPES: readonly string[] = [
  CONTENT_READ_SCOPE,
  ASSET_READ_SCOPE,
]

/**
 * What the protected-resource document and the `401` challenge advertise — a
 * superset of {@link MCP_REQUIRED_SCOPES} that clients copy verbatim into
 * their registration and authorization requests. The write scopes must be
 * here or agents connect read-only and never see the write tools.
 * `offline_access` must be here twice over: a client that registers without
 * it is refused with `invalid_scope` when it requests it later, and one that
 * never requests it gets no refresh token, which five-minute access tokens
 * make unusable. Nothing beyond the required pair is enforced, so declining
 * a scope costs tools or a refresh token, never the connection.
 */
export const MCP_SUPPORTED_SCOPES: readonly string[] = [
  CONTENT_READ_SCOPE,
  CONTENT_WRITE_SCOPE,
  ASSET_READ_SCOPE,
  ASSET_WRITE_SCOPE,
  OFFLINE_ACCESS_SCOPE,
]
