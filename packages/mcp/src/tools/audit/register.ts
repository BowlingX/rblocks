import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { registerListAuditLogTool } from './list-audit-log.js'

/** The audit tools; the caller must hold `audit:read`. */
export function registerAuditTools(server: ToolServer, gql: GraphQLClient) {
  registerListAuditLogTool(server, gql)
}
