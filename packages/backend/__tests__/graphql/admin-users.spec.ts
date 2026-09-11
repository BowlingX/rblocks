import { ErrorCode } from '@rblocks/core/errors'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'
import { releaseWorkerUtils } from '#worker/utils.js'

import {
  createTestUser,
  getAuthPool,
  getTestAuth,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  setup,
  setUserRole,
  uniqueId,
} from '../helpers/utils.js'

setup()

afterAll(async () => {
  await releaseWorkerUtils()
})

const SearchUsers = graphql(`
  query AdminSearchUsers($query: String, $status: ManagedUserStatus) {
    searchManagedUsers(pQuery: $query, pStatus: $status, first: 50) {
      nodes {
        rowId
        email
        role
        status
        hasPassword
      }
    }
  }
`)

const InviteUser = graphql(`
  mutation AdminInviteUser($input: InvitationInput!) {
    inviteUser(input: $input) {
      user {
        rowId
        email
        role
        status
      }
    }
  }
`)

const SetUserRole = graphql(`
  mutation AdminSetUserRole($userId: String!, $role: UserRole!) {
    setUserRole(input: { pUserId: $userId, pRole: $role }) {
      result {
        rowId
        role
      }
    }
  }
`)

const BanUser = graphql(`
  mutation AdminBanUser($userId: String!, $reason: String) {
    banUser(input: { pUserId: $userId, pReason: $reason }) {
      result {
        status
        banReason
      }
    }
  }
`)

const DeleteUser = graphql(`
  mutation AdminDeleteUser($userId: String!) {
    deleteUser(input: { pUserId: $userId }) {
      result
    }
  }
`)

type GqlError = { message: string; extensions?: { code?: string } }

let adminHeaders: Headers
let adminId: string

beforeAll(async () => {
  const admin = await createTestUser(`${uniqueId('admin')}@example.com`)
  await setUserRole(admin.id, 'admin')
  adminId = admin.id
  adminHeaders = (await loginTestUser(admin.id)).headers
})

describe('user administration over GraphQL', () => {
  test('is refused without user_manage', async () => {
    const member = await createTestUser(`${uniqueId('member')}@example.com`)
    const { headers } = await loginTestUser(member.id)
    const result = await runAuthenticatedGraphQLQuery(SearchUsers, headers, {})
    const [error] = (result.errors ?? []) as GqlError[]
    expect(error?.extensions?.code).toBe('FORBIDDEN')
  })

  test('invites, lists and promotes a user', async () => {
    const email = `${uniqueId('invitee')}@example.com`
    const invited = await runAuthenticatedGraphQLQuery(
      InviteUser,
      adminHeaders,
      {
        input: { email, role: 'publisher' },
      },
    )
    expect(invited.errors).toBeUndefined()
    const user = invited.data?.inviteUser?.user
    expect(user).toMatchObject({ email, role: 'publisher', status: 'invited' })

    const listed = await runAuthenticatedGraphQLQuery(
      SearchUsers,
      adminHeaders,
      {
        query: email.split('@')[0],
        status: 'invited',
      },
    )
    expect(listed.data?.searchManagedUsers?.nodes).toEqual([
      expect.objectContaining({ rowId: user?.rowId, hasPassword: false }),
    ])

    const promoted = await runAuthenticatedGraphQLQuery(
      SetUserRole,
      adminHeaders,
      {
        userId: user!.rowId,
        role: 'admin',
      },
    )
    expect(promoted.data?.setUserRole?.result?.role).toBe('admin')
  })

  test('refuses a duplicate invitation with a typed code', async () => {
    const email = `${uniqueId('dup')}@example.com`
    await createTestUser(email)
    const result = await runAuthenticatedGraphQLQuery(
      InviteUser,
      adminHeaders,
      {
        input: { email },
      },
    )
    const [error] = (result.errors ?? []) as GqlError[]
    expect(error?.extensions?.code).toBe(ErrorCode.UserExists)
  })

  test('refuses changing your own role with a typed code', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      SetUserRole,
      adminHeaders,
      {
        userId: adminId,
        role: 'user',
      },
    )
    const [error] = (result.errors ?? []) as GqlError[]
    expect(error?.extensions?.code).toBe(ErrorCode.SelfAdminAction)
  })

  test('banning ends the user session', async () => {
    const member = await createTestUser(`${uniqueId('banned')}@example.com`)
    const { headers } = await loginTestUser(member.id)
    expect(await getTestAuth().api.getSession({ headers })).not.toBeNull()

    const banned = await runAuthenticatedGraphQLQuery(BanUser, adminHeaders, {
      userId: member.id,
      reason: 'spam',
    })
    expect(banned.data?.banUser?.result).toEqual({
      status: 'banned',
      banReason: 'spam',
    })
    expect(await getTestAuth().api.getSession({ headers })).toBeNull()
  })

  test('deleting removes the user and writes an audit row', async () => {
    const member = await createTestUser(`${uniqueId('gone')}@example.com`)
    const deleted = await runAuthenticatedGraphQLQuery(
      DeleteUser,
      adminHeaders,
      {
        userId: member.id,
      },
    )
    expect(deleted.data?.deleteUser?.result).toBe(true)

    const { rows } = await getAuthPool().query(
      `select d.target_user_id from app_public.audit_admin_detail d
       join app_public.audit_log al on al.id = d.audit_id
       where al.action = 'USER_DELETED' and d.target_user_id = $1`,
      [member.id],
    )
    expect(rows).toHaveLength(1)
  })
})
