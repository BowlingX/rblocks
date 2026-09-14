import { beforeEach, describe, expect, it } from 'vitest'

import {
  InviteUserMutation,
  ListUsersQuery,
  SetUserRoleMutation,
} from '#graphql/operations.js'
import {
  answer,
  callTool,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'

import type { InviteUserInput } from './invite-user.js'
import type { ListUsersInput } from './list-users.js'
import type { SetUserRoleInput } from './set-user-role.js'

import { registerInviteUserTool } from './invite-user.js'
import { registerListUsersTool } from './list-users.js'
import { registerSetUserRoleTool } from './set-user-role.js'

let client = recordingClient()

const GRACE = {
  rowId: 'u-grace',
  name: 'Grace Editor',
  email: 'grace@example.com',
  role: 'publisher' as const,
  status: 'active' as const,
  createdAt: '2026-05-01T10:00:00.000Z',
  lastSeenAt: null,
}

const GRACE_SUMMARY = {
  userId: 'u-grace',
  name: 'Grace Editor',
  email: 'grace@example.com',
  role: 'publisher',
  status: 'active',
  createdAt: '2026-05-01T10:00:00.000Z',
  lastSeenAt: null,
}

beforeEach(() => {
  client = recordingClient()
})

describe('list_users', () => {
  const listUsers = (args: Partial<ListUsersInput>) =>
    callTool((server) => registerListUsersTool(server, client.gql), args)

  it('passes the filters through and reports the next page', async () => {
    client.respondWith(
      answer(ListUsersQuery, {
        searchManagedUsers: {
          nodes: [GRACE, null],
          pageInfo: { hasNextPage: true, endCursor: 'c2' },
          totalCount: 7,
        },
      }),
    )
    const result = await listUsers({
      query: 'gra',
      role: 'publisher',
      limit: 1,
    })
    expect(client.lastCall().variables).toEqual({
      query: 'gra',
      role: 'publisher',
      status: null,
      first: 1,
      after: null,
    })
    expect(result.structuredContent).toEqual({
      users: [GRACE_SUMMARY],
      totalCount: 7,
      nextCursor: 'c2',
    })
  })

  it('has no cursor on the last page', async () => {
    client.respondWith(
      answer(ListUsersQuery, {
        searchManagedUsers: {
          nodes: [],
          pageInfo: { hasNextPage: false, endCursor: 'c9' },
          totalCount: 0,
        },
      }),
    )
    const result = await listUsers({})
    expect(result.structuredContent).toMatchObject({ nextCursor: null })
  })
})

describe('invite_user', () => {
  const inviteUser = (args: InviteUserInput) =>
    callTool((server) => registerInviteUserTool(server, client.gql), args)

  it('creates the invitation with the defaults filled in', async () => {
    client.respondWith(
      answer(InviteUserMutation, {
        inviteUser: { user: { ...GRACE, status: 'invited' } },
      }),
    )
    const result = await inviteUser({
      email: 'grace@example.com',
      role: 'user',
    })
    expect(client.lastCall().variables).toEqual({
      input: { email: 'grace@example.com', name: null, role: 'user' },
    })
    expect(result.structuredContent).toMatchObject({ status: 'invited' })
  })

  it('reports a missing payload as an error', async () => {
    client.respondWith(answer(InviteUserMutation, { inviteUser: null }))
    const result = await inviteUser({
      email: 'grace@example.com',
      role: 'user',
    })
    expect(result.isError).toBe(true)
  })
})

describe('set_user_role', () => {
  const setUserRole = (args: SetUserRoleInput) =>
    callTool((server) => registerSetUserRoleTool(server, client.gql), args)

  it('changes the role of someone else', async () => {
    client.respondWith(
      answer(SetUserRoleMutation, {
        setUserRole: { result: { ...GRACE, role: 'admin' } },
      }),
    )
    const result = await setUserRole({ userId: 'u-grace', role: 'admin' })
    expect(client.lastCall().variables).toEqual({
      userId: 'u-grace',
      role: 'admin',
    })
    expect(result.structuredContent).toMatchObject({ role: 'admin' })
  })
})
