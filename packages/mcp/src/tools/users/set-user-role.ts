import { z } from 'zod'

import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { SetUserRoleMutation } from '#graphql/operations.js'
import { errorResult, jsonResult } from '#tools/result.js'

import {
  UserRoleSchema,
  UserSummarySchema,
  userSummary,
} from './user-summary.js'

const DESCRIPTION = [
  'Change the role of an account by the id list_users returned. Your own',
  'account and the last active admin are refused. Requires the user:manage',
  'scope.',
].join(' ')

const InputSchema = z.object({
  userId: z.string().describe('Account id, as returned by list_users.'),
  role: UserRoleSchema.describe('The new role.'),
})

export type SetUserRoleInput = z.infer<typeof InputSchema>

export function registerSetUserRoleTool(
  server: ToolServer,
  gql: GraphQLClient,
) {
  server.registerTool(
    'set_user_role',
    {
      title: 'Set user role',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: UserSummarySchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (input) => {
      const data = await gql(SetUserRoleMutation, {
        userId: input.userId,
        role: input.role,
      })
      const user = data.setUserRole?.result
      if (!user) return errorResult(`No user "${input.userId}".`)
      return jsonResult(userSummary(user))
    },
  )
}
