import { describe, expect, test } from 'vitest'

import {
  createTestUser,
  getAuthPool,
  loginTestUser,
  revokeUserSessions,
  runGraphQLQuery,
  setup,
} from '../helpers/utils.js'

setup()

const QUERY = 'query IsAuthenticatedStale { isAuthenticated }'

describe('stale session cookies', () => {
  test('fails closed with UNAUTHENTICATED when the session was revoked', async () => {
    const user = await createTestUser('stale-session@example.com')
    const { headers } = await loginTestUser(user.id)

    const before = await runGraphQLQuery({ query: QUERY, headers })
    expect(before.errors).toBeUndefined()
    expect(before.data?.['isAuthenticated']).toBe(true)

    await revokeUserSessions(user.id)

    const after = await runGraphQLQuery({ query: QUERY, headers })
    expect(after.errors).toMatchObject([
      {
        message: 'Authentication required',
        extensions: { code: 'UNAUTHENTICATED' },
      },
    ])
  })

  test('fails closed once the user is banned', async () => {
    const user = await createTestUser('banned-session@example.com')
    const { headers } = await loginTestUser(user.id)

    await getAuthPool().query(`update "user" set banned = true where id = $1`, [
      user.id,
    ])

    const after = await runGraphQLQuery({ query: QUERY, headers })
    expect(after.errors).toMatchObject([
      { extensions: { code: 'UNAUTHENTICATED' } },
    ])
  })

  test('requests without a session cookie still resolve as anonymous', async () => {
    const result = await runGraphQLQuery({ query: QUERY })
    expect(result.errors).toBeUndefined()
    expect(result.data?.['isAuthenticated']).toBe(false)
  })
})
