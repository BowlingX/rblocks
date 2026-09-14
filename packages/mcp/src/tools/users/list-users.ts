import { z } from 'zod'

import type { McpListUsersQuery } from '#gql/graphql.js'
import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { ListUsersQuery } from '#graphql/operations.js'
import { jsonResult } from '#tools/result.js'

import {
  UserRoleSchema,
  UserStatusSchema,
  UserSummarySchema,
  userSummary,
} from './user-summary.js'

const DESCRIPTION = [
  'List the accounts of this workspace, newest first, with their role and',
  'status. Filter by a name or email search, a role or a status; page with',
  'the returned cursor. Requires the user:manage scope.',
].join(' ')

const InputSchema = z.object({
  query: z
    .string()
    .optional()
    .describe('Matches the start of words in the name or email.'),
  role: UserRoleSchema.optional().describe('Only accounts with this role.'),
  status: UserStatusSchema.optional().describe('Only accounts in this state.'),
  limit: z.number().int().min(1).max(100).default(25),
  cursor: z.string().optional().describe('`nextCursor` of the previous page.'),
})

export type ListUsersInput = z.infer<typeof InputSchema>

const OutputSchema = z.object({
  users: z.array(UserSummarySchema),
  totalCount: z.number().int(),
  nextCursor: z.string().nullable(),
})

function listVariables(input: ListUsersInput) {
  return {
    query: input.query ?? null,
    role: input.role ?? null,
    status: input.status ?? null,
    first: input.limit,
    after: input.cursor ?? null,
  }
}

type UsersPage = McpListUsersQuery['searchManagedUsers']

function pageOf(page: UsersPage) {
  const nodes = page?.nodes ?? []
  const { hasNextPage, endCursor } = page?.pageInfo ?? {}
  return {
    users: nodes.flatMap((node) => (node ? [userSummary(node)] : [])),
    totalCount: page?.totalCount ?? 0,
    nextCursor: hasNextPage ? (endCursor ?? null) : null,
  }
}

export function registerListUsersTool(server: ToolServer, gql: GraphQLClient) {
  server.registerTool(
    'list_users',
    {
      title: 'List users',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (input) => {
      const data = await gql(ListUsersQuery, listVariables(input))
      return jsonResult(pageOf(data.searchManagedUsers))
    },
  )
}
