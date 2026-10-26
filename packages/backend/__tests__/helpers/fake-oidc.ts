import type { Hono } from 'hono'

import { withQuery } from '@rblocks/core/utils/url'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { http, HttpResponse } from 'msw/http'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll } from 'vitest'

export const FAKE_ISSUER = 'https://idp.example.com'
export const FAKE_CLIENT_ID = 'cms-client'
export const FAKE_CLIENT_SECRET = 'cms-secret'

interface FakeIdentity {
  sub: string
  email: string
  emailVerified?: boolean
  name?: string
  claims?: Record<string, unknown>
}

const KID = 'fake-oidc-key'

/** In-process OpenID provider: discovery, JWKS and a token endpoint that mints ID tokens for issued codes. */
export function installFakeOidcIssuer() {
  const codes = new Map<string, FakeIdentity>()
  let privateKey: CryptoKey
  let jwk: Record<string, unknown>

  const server = setupServer(
    http.get(`${FAKE_ISSUER}/.well-known/openid-configuration`, () =>
      HttpResponse.json({
        issuer: FAKE_ISSUER,
        authorization_endpoint: `${FAKE_ISSUER}/authorize`,
        token_endpoint: `${FAKE_ISSUER}/token`,
        jwks_uri: `${FAKE_ISSUER}/jwks`,
        token_endpoint_auth_methods_supported: ['client_secret_basic'],
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'],
      }),
    ),
    http.get(`${FAKE_ISSUER}/jwks`, () => HttpResponse.json({ keys: [jwk] })),
    http.post(`${FAKE_ISSUER}/token`, async ({ request }) => {
      const form = new URLSearchParams(await request.text())
      const identity = codes.get(form.get('code') ?? '')
      if (!identity) {
        return HttpResponse.json({ error: 'invalid_grant' }, { status: 400 })
      }
      const idToken = await new SignJWT({
        email: identity.email,
        email_verified: identity.emailVerified ?? true,
        name: identity.name ?? identity.email,
        ...identity.claims,
      })
        .setProtectedHeader({ alg: 'RS256', kid: KID })
        .setIssuer(FAKE_ISSUER)
        .setAudience(FAKE_CLIENT_ID)
        .setSubject(identity.sub)
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(privateKey)
      return HttpResponse.json({
        access_token: `at-${identity.sub}`,
        id_token: idToken,
        token_type: 'Bearer',
        expires_in: 300,
      })
    }),
  )

  beforeAll(async () => {
    const pair = await generateKeyPair('RS256')
    privateKey = pair.privateKey
    jwk = {
      ...(await exportJWK(pair.publicKey)),
      kid: KID,
      alg: 'RS256',
      use: 'sig',
    }
    server.listen({ onUnhandledFrame: 'bypass' })
  })
  afterEach(() => codes.clear())
  afterAll(() => server.close())

  return {
    issueCode(identity: FakeIdentity) {
      const code = `code-${identity.sub}-${Math.random().toString(36).slice(2)}`
      codes.set(code, identity)
      return code
    },
  }
}

export const SSO_CALLBACK_URL = 'http://localhost:3000/rblocks/editor'
export const SSO_ERROR_URL =
  'http://localhost:3000/rblocks/editor?auth-action=sso-error'

function collectCookies(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0]!)
    .join('; ')
}

/** Drives sign-in through the fake issuer and returns the final redirect plus the cookies it set. */
export async function signInWithSso(
  app: Hono,
  providerId: string,
  code: string,
  options: { headers?: Record<string, string> } = {},
) {
  const start = await app.request('/api/auth/sign-in/sso', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    body: JSON.stringify({
      providerId,
      callbackURL: SSO_CALLBACK_URL,
      errorCallbackURL: SSO_ERROR_URL,
    }),
  })
  if (start.status !== 200) {
    return {
      status: start.status,
      body: await start.json(),
      location: null,
      cookies: '',
    }
  }
  const { url } = (await start.json()) as { url: string }
  const state = new URL(url).searchParams.get('state')!
  const stateCookies = [options.headers?.['cookie'], collectCookies(start)]
    .filter(Boolean)
    .join('; ')

  const callback = await app.request(
    withQuery(`/api/auth/sso/callback/${providerId}`, { code, state }),
    { headers: { cookie: stateCookies } },
  )
  return {
    status: callback.status,
    body: null,
    location: callback.headers.get('location'),
    cookies: collectCookies(callback),
  }
}
