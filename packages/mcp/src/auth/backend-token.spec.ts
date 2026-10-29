import type { AuthInfo } from '@modelcontextprotocol/server'

import {
  decodeBasicCredentials,
  verifyDpopProof,
} from '@better-auth/core/oauth2'
import { expect, it, vi } from 'vitest'

import { ToolErrorCode } from '#tools/result.js'

import {
  createBackendCredentials,
  createExchangeState,
  ExchangeRefusedError,
} from './backend-token.js'
import { refusingRejected } from './rejected-token.js'

const AUTH_URL = 'http://backend.internal:9005/api/auth'
const TOKEN_ENDPOINT = `${AUTH_URL}/oauth2/token`
const BACKEND_URL = 'https://cms.example.com'
const client = { clientId: 'mcp', clientSecret: 'mcp-secret' }

function caller(token: string): AuthInfo {
  return { token, clientId: 'agent', scopes: [] }
}

function authorizationServer(
  answer: () => Response = () =>
    Response.json({ access_token: 'backend-token', expires_in: 300 }),
) {
  return vi.fn<typeof fetch>(() => Promise.resolve(answer()))
}

const exchanges = (fetchFn: ReturnType<typeof authorizationServer>) =>
  fetchFn.mock.calls.filter(([url]) => url === TOKEN_ENDPOINT)

function credentials(fetchFn: typeof fetch) {
  return createBackendCredentials({
    authUrl: AUTH_URL,
    backendUrl: BACKEND_URL,
    client,
    fetchFn,
  })
}

it('exchanges the caller token as the resource-server client, proving the public token endpoint', async () => {
  const fetchFn = authorizationServer()
  await credentials(fetchFn)(caller('subject-token'))

  const [[url, init]] = exchanges(fetchFn) as [[string, RequestInit]]
  const headers = new Headers(init.headers)
  expect(url).toBe(TOKEN_ENDPOINT)
  expect(init.method).toBe('POST')
  expect(decodeBasicCredentials(headers.get('authorization')!)).toMatchObject(
    client,
  )
  expect(Object.fromEntries(new URLSearchParams(String(init.body)))).toEqual({
    grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
    subject_token: 'subject-token',
    subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
  })
  await expect(
    verifyDpopProof({
      proofJwt: headers.get('dpop')!,
      method: 'POST',
      url: `${BACKEND_URL}/api/auth/oauth2/token`,
    }),
  ).resolves.toBeDefined()
})

it('signs a fresh proof with the token hash for every backend request', async () => {
  const credential = await credentials(authorizationServer())(caller('subject'))
  const first = credential.headers(
    'GET',
    'ws://backend.internal:9005/api/collaboration?x=1',
  )
  const second = credential.headers(
    'GET',
    'ws://backend.internal:9005/api/collaboration',
  )

  expect(first.authorization).toBe('DPoP backend-token')
  expect(first.dpop).not.toBe(second.dpop)
  await expect(
    verifyDpopProof({
      proofJwt: first.dpop,
      method: 'GET',
      url: `${BACKEND_URL}/api/collaboration`,
      accessToken: 'backend-token',
      requireAth: true,
    }),
  ).resolves.toBeDefined()
})

it('proves the websocket URL itself without a public backend URL', async () => {
  const backend = createBackendCredentials({
    authUrl: `${BACKEND_URL}/api/auth`,
    client,
    fetchFn: authorizationServer(),
  })
  const { dpop } = (await backend(caller('subject'))).headers(
    'GET',
    'wss://cms.example.com/api/collaboration',
  )
  await expect(
    verifyDpopProof({
      proofJwt: dpop,
      method: 'GET',
      url: `${BACKEND_URL}/api/collaboration`,
    }),
  ).resolves.toBeDefined()
})

it('exchanges each caller token once, also for concurrent requests', async () => {
  const fetchFn = authorizationServer()
  const backend = credentials(fetchFn)
  await Promise.all([backend(caller('a')), backend(caller('a'))])
  await backend(caller('a'))
  expect(exchanges(fetchFn)).toHaveLength(1)
  await backend(caller('b'))
  expect(exchanges(fetchFn)).toHaveLength(2)
})

it('reuses the exchanges and proof key of credentials given the same state', async () => {
  const fetchFn = authorizationServer()
  const options = {
    authUrl: AUTH_URL,
    backendUrl: BACKEND_URL,
    client,
    fetchFn,
    state: createExchangeState(),
  }
  const url = `${BACKEND_URL}/api/graphql`
  const proofOf = async (
    backend: ReturnType<typeof createBackendCredentials>,
  ) => (await backend(caller('a'))).headers('GET', url).dpop

  const first = await verifyDpopProof({
    proofJwt: await proofOf(createBackendCredentials(options)),
    method: 'GET',
    url,
  })
  const second = proofOf(createBackendCredentials(options))

  await expect(
    verifyDpopProof({
      proofJwt: await second,
      method: 'GET',
      url,
      expectedJkt: first.jkt,
    }),
  ).resolves.toBeDefined()
  expect(exchanges(fetchFn)).toHaveLength(1)
})

it('exchanges again once the backend token is about to expire', async () => {
  vi.useFakeTimers()
  try {
    const fetchFn = authorizationServer()
    const backend = credentials(fetchFn)
    await backend(caller('a'))
    vi.advanceTimersByTime(271_000)
    await backend(caller('a'))
    expect(exchanges(fetchFn)).toHaveLength(2)
  } finally {
    vi.useRealTimers()
  }
})

it('exchanges again for a backend token the backend refused', async () => {
  const fetchFn = authorizationServer()
  const backend = credentials(fetchFn)
  const { token } = await backend(caller('a'))
  await backend(caller('a'), 'an-older-token')
  expect(exchanges(fetchFn)).toHaveLength(1)
  await backend(caller('a'), token)
  expect(exchanges(fetchFn)).toHaveLength(2)
})

it('refuses the caller token once the authorization server no longer exchanges it', async () => {
  const fetchFn = authorizationServer(() =>
    Response.json({ error: 'invalid_grant' }, { status: 400 }),
  )
  await expect(credentials(fetchFn)(caller('revoked'))).rejects.toBeInstanceOf(
    ExchangeRefusedError,
  )
  const verifier = refusingRejected({
    verifyAccessToken: (token) => Promise.resolve(caller(token)),
  })
  await expect(verifier.verifyAccessToken('revoked')).rejects.toThrow('revoked')
})

it('names a missing second factor and keeps the caller token, so the call after enrolling succeeds', async () => {
  let enrolled = false
  const backend = credentials(
    authorizationServer(() =>
      enrolled
        ? Response.json({ access_token: 'backend-token', expires_in: 300 })
        : Response.json(
            { error: 'insufficient_user_authentication' },
            { status: 400 },
          ),
    ),
  )
  await expect(backend(caller('pending'))).rejects.toMatchObject({
    code: ToolErrorCode.SecondFactorRequired,
  })
  const verifier = refusingRejected({
    verifyAccessToken: (token) => Promise.resolve(caller(token)),
  })
  await expect(verifier.verifyAccessToken('pending')).resolves.toBeDefined()

  enrolled = true
  await expect(backend(caller('pending'))).resolves.toMatchObject({
    token: 'backend-token',
  })
})

it('retries an exchange that failed for another reason', async () => {
  const fetchFn = authorizationServer(() =>
    Response.json({ error: 'invalid_client' }, { status: 401 }),
  )
  const backend = credentials(fetchFn)
  await expect(backend(caller('a'))).rejects.toThrow(
    'Token exchange failed: 401',
  )
  await expect(backend(caller('a'))).rejects.toThrow(
    'Token exchange failed: 401',
  )
  expect(exchanges(fetchFn)).toHaveLength(2)
})
