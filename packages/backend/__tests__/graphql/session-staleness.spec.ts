import { DPOP_SIGNING_ALGORITHMS } from '@better-auth/core/oauth2'
import { describe, expect, test, vi } from 'vitest'

import { bearerHeaders } from '../helpers/oauth.js'
import {
  createTestUser,
  getAuthPool,
  loginTestUser,
  postGraphQL,
  revokeUserSessions,
  runGraphQLQuery,
  setup,
} from '../helpers/utils.js'

setup()

const QUERY = 'query IsAuthenticatedStale { isAuthenticated }'

function postQuery(
  credential: Headers | Record<string, string>,
  accept: string,
) {
  const headers = new Headers(credential)
  headers.set('accept', accept)
  return postGraphQL({ query: QUERY, headers })
}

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

describe('refused credentials', () => {
  test('answer 401 with plain challenges in the media type the client prefers, without printing the error', async () => {
    using printed = vi.spyOn(console, 'error')
    const user = await createTestUser('refused-session@example.com')
    const { headers } = await loginTestUser(user.id)
    await revokeUserSessions(user.id)

    const response = await postQuery(
      headers,
      'application/graphql-response+json,application/json;q=0.9',
    )

    expect(response.status).toBe(401)
    expect(response.headers.get('content-type')).toContain(
      'application/graphql-response+json',
    )
    expect(await response.json()).toEqual({
      errors: [
        {
          message: 'Authentication required',
          extensions: { code: 'UNAUTHENTICATED' },
        },
      ],
    })
    expect(response.headers.get('www-authenticate')).toBe(
      `Bearer, DPoP algs="${DPOP_SIGNING_ALGORITHMS.join(' ')}"`,
    )
    expect(printed).not.toHaveBeenCalled()
  })

  test('answer an invalid access token with 401 and a challenge in application/json for legacy clients', async () => {
    using printed = vi.spyOn(console, 'error')

    const response = await postQuery(
      bearerHeaders('not-a-token'),
      'application/json',
    )

    expect(response.status).toBe(401)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(await response.json()).toEqual({
      errors: [
        {
          message: 'Invalid or expired access token',
          extensions: { code: 'UNAUTHENTICATED' },
        },
      ],
    })
    const challenge = response.headers.get('www-authenticate')
    expect(challenge).toContain(
      'Bearer error="invalid_token", error_description="Invalid or expired access token"',
    )
    expect(challenge).toContain('DPoP error="invalid_token"')
    expect(printed).not.toHaveBeenCalled()
  })
})
