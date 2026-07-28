import type { JWTPayload, KeyObject } from 'jose'

import { OAuthErrorCode } from '@modelcontextprotocol/server'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { createJwksVerifier } from './verifier.js'

const INVALID_TOKEN = { code: OAuthErrorCode.InvalidToken }

const JWKS_URL = 'https://auth.example.com/api/auth/jwks'
const ISSUER = 'https://auth.example.com/api/auth'
const AUDIENCE = 'https://app.example.com/api/mcp'

let privateKey: KeyObject | CryptoKey
let jwks: string

beforeAll(async () => {
  const pair = await generateKeyPair('EdDSA', { crv: 'Ed25519' })
  privateKey = pair.privateKey
  const jwk = await exportJWK(pair.publicKey)
  jwks = JSON.stringify({ keys: [{ ...jwk, alg: 'EdDSA', kid: 'test-key' }] })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function serveJwks() {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response(jwks, { headers: { 'content-type': 'application/json' } }),
      ),
    ),
  )
}

function sign(payload: JWTPayload, expiresIn = '5m') {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'EdDSA', kid: 'test-key' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(privateKey)
}

function verifier() {
  serveJwks()
  return createJwksVerifier({
    jwksUrl: JWKS_URL,
    issuer: ISSUER,
    audience: AUDIENCE,
  })
}

const claims = {
  iss: ISSUER,
  aud: AUDIENCE,
  sub: 'user-1',
  azp: 'client-1',
  sid: 'session-1',
  scope: 'content:read content:write',
}

describe('createJwksVerifier', () => {
  it('maps a valid token onto AuthInfo', async () => {
    const token = await sign(claims)
    const info = await verifier().verifyAccessToken(token)
    expect(info).toMatchObject({
      token,
      clientId: 'client-1',
      scopes: ['content:read', 'content:write'],
      extra: { subject: 'user-1', sessionId: 'session-1' },
    })
    expect(info.expiresAt).toBeTypeOf('number')
    expect(info.resource?.toString()).toBe(AUDIENCE)
  })

  it('accepts an array audience that contains the resource', async () => {
    const token = await sign({
      ...claims,
      aud: [AUDIENCE, `${ISSUER}/oauth2/userinfo`],
    })
    await expect(verifier().verifyAccessToken(token)).resolves.toMatchObject({
      clientId: 'client-1',
    })
  })

  it('falls back to sub when azp is absent', async () => {
    const { azp: _azp, ...withoutAzp } = claims
    const token = await sign(withoutAzp)
    const info = await verifier().verifyAccessToken(token)
    expect(info.clientId).toBe('user-1')
  })

  it('reports no scopes when the claim is absent', async () => {
    const { scope: _scope, ...withoutScope } = claims
    const token = await sign(withoutScope)
    const info = await verifier().verifyAccessToken(token)
    expect(info.scopes).toEqual([])
  })

  it('rejects a token from another issuer', async () => {
    const token = await sign({ ...claims, iss: 'https://evil.example.com' })
    await expect(verifier().verifyAccessToken(token)).rejects.toMatchObject(
      INVALID_TOKEN,
    )
  })

  it('rejects a token minted for another resource', async () => {
    const token = await sign({ ...claims, aud: 'https://other.example.com' })
    await expect(verifier().verifyAccessToken(token)).rejects.toMatchObject(
      INVALID_TOKEN,
    )
  })

  it('rejects an expired token', async () => {
    const token = await sign(claims, '-1m')
    await expect(verifier().verifyAccessToken(token)).rejects.toMatchObject(
      INVALID_TOKEN,
    )
  })

  it('rejects a token without an expiry', async () => {
    const token = await new SignJWT(claims)
      .setProtectedHeader({ alg: 'EdDSA', kid: 'test-key' })
      .setIssuedAt()
      .sign(privateKey)
    await expect(verifier().verifyAccessToken(token)).rejects.toMatchObject({
      ...INVALID_TOKEN,
      message: 'Token is missing an exp claim',
    })
  })

  it('rejects a token signed by an unknown key', async () => {
    const other = await generateKeyPair('EdDSA', { crv: 'Ed25519' })
    const token = await new SignJWT(claims)
      .setProtectedHeader({ alg: 'EdDSA', kid: 'test-key' })
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(other.privateKey)
    await expect(verifier().verifyAccessToken(token)).rejects.toMatchObject(
      INVALID_TOKEN,
    )
  })

  it('rejects a token with neither azp nor sub', async () => {
    const { azp: _azp, sub: _sub, ...anonymous } = claims
    const token = await sign(anonymous)
    await expect(verifier().verifyAccessToken(token)).rejects.toMatchObject({
      ...INVALID_TOKEN,
      message: 'Token is missing an azp or sub claim',
    })
  })

  it('rejects an opaque token', async () => {
    await expect(
      verifier().verifyAccessToken('not-a-jwt-at-all'),
    ).rejects.toMatchObject(INVALID_TOKEN)
  })
})
