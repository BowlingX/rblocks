import type { AuthInfo } from '@modelcontextprotocol/server'

import { expect, it, vi } from 'vitest'

import { createBackendCredentials } from '#auth/backend-token.js'
import { ToolErrorCode } from '#tools/result.js'

import { createGraphQLClient } from './client.js'
import { FindDocumentsQuery } from './operations.js'

const AUTH_URL = 'http://backend.internal:9005/api/auth'
const TOKEN_ENDPOINT = `${AUTH_URL}/oauth2/token`
const ENDPOINT = 'http://backend.internal:9005/api/graphql'
const authInfo: AuthInfo = { token: 'caller', clientId: 'agent', scopes: [] }
const VARIABLES = { query: 'home' }

const refused = () =>
  Response.json(
    {
      errors: [
        {
          message: 'Authentication required',
          extensions: { code: 'UNAUTHENTICATED' },
        },
      ],
    },
    { status: 401 },
  )

function backend(
  exchangeAnswers: (() => Response)[],
  graphql: (token: string | null) => Response,
) {
  const fetchFn = vi.fn<typeof fetch>((url, init) => {
    if (url === TOKEN_ENDPOINT)
      return Promise.resolve(exchangeAnswers.shift()!())
    const authorization = new Headers(init?.headers).get('authorization')
    return Promise.resolve(graphql(authorization))
  })
  const execute = createGraphQLClient({
    endpoint: ENDPOINT,
    authInfo,
    backendCredentials: createBackendCredentials({
      authUrl: AUTH_URL,
      client: { clientId: 'mcp', clientSecret: 'mcp-secret' },
      fetchFn,
    }),
    fetchFn,
  })
  const calls = (target: string) =>
    fetchFn.mock.calls.filter(([url]) => url === target).length
  return { execute, calls }
}

const issued = (token: string) => () =>
  Response.json({ access_token: token, expires_in: 300 })

it('exchanges a refused credential once more and retries with it', async () => {
  const { execute, calls } = backend(
    [issued('stale'), issued('fresh')],
    (authorization) =>
      authorization === 'DPoP fresh'
        ? Response.json({ data: { findDocuments: { nodes: [] } } })
        : refused(),
  )
  await expect(execute(FindDocumentsQuery, VARIABLES)).resolves.toEqual({
    findDocuments: { nodes: [] },
  })
  expect(calls(TOKEN_ENDPOINT)).toBe(2)
})

it('names a second factor the account must set up when the fresh exchange is refused for it', async () => {
  const { execute, calls } = backend(
    [
      issued('stale'),
      () =>
        Response.json(
          { error: 'insufficient_user_authentication' },
          { status: 400 },
        ),
    ],
    refused,
  )
  await expect(execute(FindDocumentsQuery, VARIABLES)).rejects.toMatchObject({
    code: ToolErrorCode.SecondFactorRequired,
  })
  expect(calls(ENDPOINT)).toBe(1)
})
