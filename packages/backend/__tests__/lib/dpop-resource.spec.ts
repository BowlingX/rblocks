import { SCOPE_BY_PERMISSION } from '@rblocks/core/auth-actions'
import { decodeJwt } from 'jose'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { config } from '#config.js'

import { IsAuthenticatedDocument } from '../gql/graphql.js'
import {
  type DpopKey,
  dpopHeaders,
  dpopKey,
  dpopProof,
  tokenRequestProof,
} from '../helpers/dpop.js'
import {
  bearerHeaders,
  createTestOAuthClient,
  fetchClientCredentialsToken,
} from '../helpers/oauth.js'
import {
  getTestApp,
  postGraphQL,
  runGraphQLQuery,
  setup,
} from '../helpers/utils.js'
import {
  openWsSubscriber,
  startWsServer,
  upgradeOutcome,
  type WsTestServer,
} from '../helpers/ws.js'

setup()

const GRAPHQL = { htm: 'POST', htu: 'http://localhost/api/graphql' }

async function boundToken(key: DpopKey) {
  const client = await createTestOAuthClient({
    scopes: [SCOPE_BY_PERMISSION.content_read],
  })
  const { access_token: token, token_type: tokenType } =
    await fetchClientCredentialsToken(getTestApp(), client, {
      headers: { dpop: await tokenRequestProof(key) },
    })
  return { token, tokenType }
}

async function isAuthenticated(headers: Record<string, string>) {
  const { data, errors } = await runGraphQLQuery({
    query: IsAuthenticatedDocument,
    headers,
  })
  const [error] = (errors ?? []) as { message: string }[]
  return data?.isAuthenticated ?? error?.message
}

describe('DPoP-bound access tokens at GraphQL', () => {
  test('are issued bound to the proof key', async () => {
    const key = await dpopKey()
    const { token, tokenType } = await boundToken(key)
    expect(tokenType).toBe('DPoP')
    expect(decodeJwt(token)['cnf']).toEqual({ jkt: key.jkt })
  })

  test('authenticate with the DPoP scheme and a matching proof', async () => {
    const key = await dpopKey()
    const { token } = await boundToken(key)
    expect(await isAuthenticated(await dpopHeaders(key, token, GRAPHQL))).toBe(
      true,
    )
  })

  test('are refused as a bearer token', async () => {
    const { token } = await boundToken(await dpopKey())
    expect(await isAuthenticated(bearerHeaders(token))).toMatch(
      'requires the DPoP authorization scheme',
    )
  })

  test('are refused without a proof', async () => {
    const { token } = await boundToken(await dpopKey())
    expect(await isAuthenticated({ authorization: `DPoP ${token}` })).toMatch(
      'DPoP proof header is required',
    )
  })

  test('refuse a replayed proof', async () => {
    const key = await dpopKey()
    const { token } = await boundToken(key)
    const headers = await dpopHeaders(key, token, GRAPHQL)
    expect(await isAuthenticated(headers)).toBe(true)
    expect(await isAuthenticated(headers)).toMatch('already been used')
  })

  test('name a refused proof in the DPoP challenge', async () => {
    const key = await dpopKey()
    const { token } = await boundToken(key)
    const headers = await dpopHeaders(key, token, GRAPHQL)
    const post = () => postGraphQL({ query: IsAuthenticatedDocument, headers })
    expect((await post()).status).toBe(200)

    const replayed = await post()

    expect(replayed.status).toBe(401)
    expect(replayed.headers.get('www-authenticate')).toContain(
      'DPoP error="invalid_dpop_proof", error_description="DPoP proof jti has already been used"',
    )
  })

  test.each([
    ['another method', { ...GRAPHQL, htm: 'GET' }],
    ['another URL', { ...GRAPHQL, htu: 'http://localhost/api/other' }],
  ])('refuse a proof for %s', async (_, target) => {
    const key = await dpopKey()
    const { token } = await boundToken(key)
    expect(
      await isAuthenticated(await dpopHeaders(key, token, target)),
    ).toMatch('DPoP proof')
  })

  test('refuse a proof from another key', async () => {
    const { token } = await boundToken(await dpopKey())
    expect(
      await isAuthenticated(await dpopHeaders(await dpopKey(), token, GRAPHQL)),
    ).toMatch('DPoP proof')
  })

  test('refuse a proof for another token', async () => {
    const key = await dpopKey()
    const { token } = await boundToken(key)
    const { token: other } = await boundToken(key)
    expect(
      await isAuthenticated({
        authorization: `DPoP ${token}`,
        dpop: await dpopProof(key, { ...GRAPHQL, accessToken: other }),
      }),
    ).toMatch('DPoP proof')
  })
})

describe('unbound access tokens at GraphQL', () => {
  async function bearerToken() {
    const client = await createTestOAuthClient()
    const { access_token: token } = await fetchClientCredentialsToken(
      getTestApp(),
      client,
    )
    return token
  }

  test('keep working as bearer tokens', async () => {
    expect(await isAuthenticated(bearerHeaders(await bearerToken()))).toBe(true)
  })

  test('are refused with the DPoP scheme', async () => {
    const key = await dpopKey()
    const token = await bearerToken()
    expect(
      await isAuthenticated(await dpopHeaders(key, token, GRAPHQL)),
    ).toMatch('requires a DPoP-bound access token')
  })
})

describe('DPoP-bound access tokens on sockets', () => {
  let server: WsTestServer

  beforeAll(async () => {
    server = await startWsServer()
  })

  afterAll(async () => {
    await server[Symbol.asyncDispose]()
  }, 30_000)

  const upgrade = (path: string) => ({
    htm: 'GET',
    htu: new URL(path, config.AUTH_AUDIENCE).href,
  })

  test('open a collaboration socket through an unlisted host with a proof for the public URL', async () => {
    const key = await dpopKey()
    const { token } = await boundToken(key)
    const headers = await dpopHeaders(key, token, upgrade('/api/collaboration'))
    expect(await upgradeOutcome(server.port, headers)).toBe('open')
  })

  test('refuse a proof naming the unlisted host the request claims', async () => {
    const key = await dpopKey()
    const { token } = await boundToken(key)
    const headers = await dpopHeaders(key, token, {
      htm: 'GET',
      htu: `http://127.0.0.1:${server.port}/api/collaboration`,
    })
    expect(await upgradeOutcome(server.port, headers)).toContain('401')
  })

  test('refuse a collaboration upgrade as a bearer token', async () => {
    const { token } = await boundToken(await dpopKey())
    expect(await upgradeOutcome(server.port, bearerHeaders(token))).toContain(
      '401',
    )
  })

  test('check one upgrade proof for every GraphQL operation on the socket', async () => {
    const key = await dpopKey()
    const { token } = await boundToken(key)
    await using subscriber = await openWsSubscriber(
      server.port,
      await dpopHeaders(key, token, upgrade('/api/graphql')),
    )
    for (const _ of [1, 2]) {
      const message = await subscriber
        .subscribe<{ isAuthenticated: boolean }>('{ isAuthenticated }')
        .next()
      expect(message.payload?.data?.isAuthenticated).toBe(true)
    }
  })
})
