import { describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  createTestUser,
  loginTestUser,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  setup,
} from '../helpers/utils.js'

setup()

const IsAuthenticatedQuery = graphql(`
  query IsAuthenticated {
    isAuthenticated
  }
`)

const CurrentUserIdQuery = graphql(`
  query CurrentUserId {
    currentUserId
  }
`)

describe('isAuthenticated', () => {
  test('returns true for authenticated user', async () => {
    const user = await createTestUser('auth-check@example.com')
    const { headers } = await loginTestUser(user.id)

    const result = await runAuthenticatedGraphQLQuery(
      IsAuthenticatedQuery,
      headers,
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.isAuthenticated).toBe(true)
  })

  test('returns false for anonymous user', async () => {
    const result = await runAnonymousGraphQLQuery(IsAuthenticatedQuery)

    expect(result.errors).toBeUndefined()
    expect(result.data?.isAuthenticated).toBe(false)
  })
})

describe('currentUserId', () => {
  test('returns user ID for authenticated user', async () => {
    const user = await createTestUser(
      'current-user@example.com',
      'password-123',
      'Current User',
    )
    const { headers } = await loginTestUser(user.id)

    const result = await runAuthenticatedGraphQLQuery(
      CurrentUserIdQuery,
      headers,
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.currentUserId).toBe(user.id)
  })

  test('returns null for anonymous user', async () => {
    const result = await runAnonymousGraphQLQuery(CurrentUserIdQuery)

    expect(result.errors).toBeUndefined()
    expect(result.data?.currentUserId).toBeNull()
  })
})
