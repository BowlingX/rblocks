import { z } from 'zod'

import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { InviteUserMutation } from '#graphql/operations.js'
import { errorResult, jsonResult } from '#tools/result.js'

import {
  UserRoleSchema,
  UserSummarySchema,
  userSummary,
} from './user-summary.js'

const DESCRIPTION = [
  'Invite a person by email. They receive a link to set their password, or',
  'to sign in through an identity provider when password sign-in is off.',
  'Fails when an account with that email already exists. Requires the',
  'user:manage scope.',
].join(' ')

const InputSchema = z.object({
  email: z.email().describe('Address the invitation is sent to.'),
  name: z
    .string()
    .min(1)
    .optional()
    .describe('Display name; defaults to the part before the @.'),
  role: UserRoleSchema.default('user').describe(
    'Role the account starts with.',
  ),
})

export type InviteUserInput = z.infer<typeof InputSchema>

export function registerInviteUserTool(server: ToolServer, gql: GraphQLClient) {
  server.registerTool(
    'invite_user',
    {
      title: 'Invite user',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: UserSummarySchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (input) => {
      const data = await gql(InviteUserMutation, {
        input: {
          email: input.email,
          name: input.name ?? null,
          role: input.role,
        },
      })
      const user = data.inviteUser?.user
      if (!user) return errorResult('The invitation was not created.')
      return jsonResult(userSummary(user))
    },
  )
}
