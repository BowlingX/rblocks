import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { registerInviteUserTool } from './invite-user.js'
import { registerListUsersTool } from './list-users.js'
import { registerSetUserRoleTool } from './set-user-role.js'

/** The account-administration tools; the caller must hold `user:manage`. */
export function registerUserTools(server: ToolServer, gql: GraphQLClient) {
  registerListUsersTool(server, gql)
  registerInviteUserTool(server, gql)
  registerSetUserRoleTool(server, gql)
}
