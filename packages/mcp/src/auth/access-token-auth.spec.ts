import type { OAuthTokenVerifier } from '@modelcontextprotocol/server'

import {
  createInMemoryDpopReplayStore,
  deriveDpopAth,
} from '@better-auth/core/oauth2'
import { Hono } from 'hono'
import {
  calculateJwkThumbprint,
  exportJWK,
  generateKeyPair,
  SignJWT,
} from 'jose'
import { beforeAll, expect, it } from 'vitest'

import { RESOURCE } from '#__fixtures__/handler.js'

import { accessTokenAuth } from './access-token-auth.js'

const BOUND = 'bound-token'
const UNBOUND = 'unbound-token'

let key: Awaited<ReturnType<typeof generateKeyPair>>
let jkt: string

beforeAll(async () => {
  key = await generateKeyPair('ES256')
  jkt = await calculateJwkThumbprint(await exportJWK(key.publicKey))
})

const verifier: OAuthTokenVerifier = {
  verifyAccessToken: (token) =>
    Promise.resolve({
      token,
      clientId: 'client',
      scopes: ['content:read'],
      expiresAt: Math.floor(Date.now() / 1000) + 300,
      extra: token === BOUND ? { cnf: { jkt } } : {},
    }),
}

function gate() {
  return new Hono()
    .use(
      '*',
      accessTokenAuth(
        {
          verifier,
          requiredScopes: ['content:read'],
          resource: RESOURCE,
          replayStore: createInMemoryDpopReplayStore(),
        },
        { resourceMetadataUrl: `${RESOURCE}/metadata` },
      ),
    )
    .all('*', (c) => c.text('ok'))
}

async function proof(token: string, htu = RESOURCE) {
  return new SignJWT({
    htm: 'POST',
    htu,
    jti: crypto.randomUUID(),
    ath: await deriveDpopAth(token),
  })
    .setProtectedHeader({
      alg: 'ES256',
      typ: 'dpop+jwt',
      jwk: await exportJWK(key.publicKey),
    })
    .setIssuedAt()
    .sign(key.privateKey)
}

function send(
  app: ReturnType<typeof gate>,
  headers: Record<string, string> = {},
) {
  return app.request('http://internal:3100/api/mcp', {
    method: 'POST',
    headers,
  })
}

const challengeOf = (response: Response) =>
  response.headers.get('www-authenticate')

it('accepts an unbound token as a bearer', async () => {
  const response = await send(gate(), { authorization: `Bearer ${UNBOUND}` })
  expect(response.status).toBe(200)
})

it('accepts a bound token with the DPoP scheme and a proof for the resource', async () => {
  const response = await send(gate(), {
    authorization: `DPoP ${BOUND}`,
    dpop: await proof(BOUND),
  })
  expect(response.status).toBe(200)
})

it('challenges for both schemes', async () => {
  const challenge = challengeOf(await send(gate()))
  expect(challenge).toContain('Bearer error="invalid_token"')
  expect(challenge).toContain(`resource_metadata="${RESOURCE}/metadata"`)
  expect(challenge).toMatch(/DPoP error="invalid_token".*algs="EdDSA ES256/u)
})

it.each([
  ['a bound token as a bearer', { authorization: `Bearer ${BOUND}` }],
  [
    'an unbound token with the DPoP scheme',
    { authorization: `DPoP ${UNBOUND}` },
  ],
])('refuses %s', async (_, headers) => {
  const response = await send(gate(), headers)
  expect(response.status).toBe(401)
  expect(challengeOf(response)).toContain('DPoP error="invalid_token"')
})

it('refuses a replayed proof', async () => {
  const app = gate()
  const headers = { authorization: `DPoP ${BOUND}`, dpop: await proof(BOUND) }
  expect((await send(app, headers)).status).toBe(200)
  const replayed = await send(app, headers)
  expect(replayed.status).toBe(401)
  expect(challengeOf(replayed)).toContain('DPoP error="invalid_dpop_proof"')
})

it('refuses a proof for another URL', async () => {
  const response = await send(gate(), {
    authorization: `DPoP ${BOUND}`,
    dpop: await proof(BOUND, 'https://elsewhere.example.com/api/mcp'),
  })
  expect(response.status).toBe(401)
  expect(challengeOf(response)).toContain('DPoP error="invalid_dpop_proof"')
})
