import {
  ALL_OAUTH_SCOPES,
  OFFLINE_ACCESS_SCOPE,
  SCOPE_BY_PERMISSION,
  widenedAuthorizeQuery,
} from '@rblocks/core/auth-actions'
import { decodeJwt } from 'jose'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { SELF_REGISTERED_CLIENT_SCOPES } from '#lib/oauth-scopes.js'

import {
  endRefreshReuseInterval,
  refreshTokens,
  requestClientToken,
} from '../helpers/oauth.js'
import {
  createTestUser,
  getTestApp,
  loginTestUser,
  setup,
  uniqueId,
  getAuthPool,
} from '../helpers/utils.js'

setup()

const REGISTERED_SCOPES = SELF_REGISTERED_CLIENT_SCOPES.toSorted()

const MCP_RESOURCE = config.MCP_RESOURCES[0]!
const REDIRECT_URI = 'http://localhost:6274/oauth/callback'

interface RegisteredClient {
  client_id: string
  client_secret?: string
  token_endpoint_auth_method: string
  grant_types: string[]
  scope: string
}

function base64url(buffer: Buffer) {
  return buffer.toString('base64url')
}

function pkcePair() {
  const verifier = base64url(randomBytes(32))
  const challenge = base64url(createHash('sha256').update(verifier).digest())
  return { verifier, challenge }
}

async function register(body: Record<string, unknown>) {
  return getTestApp().request('/api/auth/oauth2/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** A loopback redirect URI is only valid for a native client, and only a native client may be public. */
const PUBLIC_NATIVE_CLIENT = {
  application_type: 'native',
  token_endpoint_auth_method: 'none',
} as const

async function registerMcpClient(): Promise<RegisteredClient> {
  const response = await register({
    client_name: uniqueId('mcp-client'),
    redirect_uris: [REDIRECT_URI],
    ...PUBLIC_NATIVE_CLIENT,
  })
  const body = await response.text()
  expect(response.ok, `registration failed: ${response.status} ${body}`).toBe(
    true,
  )
  return JSON.parse(body) as RegisteredClient
}

interface TokenResponse {
  access_token: string
  refresh_token?: string
  scope: string
}

let sessionHeaders: Headers
let sessionEmail: string

beforeAll(async () => {
  const user = await createTestUser(
    `${uniqueId('mcp')}@example.com`,
    'test-password-123',
  )
  sessionEmail = user.email
  sessionHeaders = (await loginTestUser(user.id)).headers
})

function sessionRequestHeaders() {
  return {
    'content-type': 'application/json',
    ...Object.fromEntries(sessionHeaders.entries()),
  }
}

async function authorize(
  clientId: string,
  challenge: string,
  scope: string = SCOPE_BY_PERMISSION.content_read,
  redirectUri: string = REDIRECT_URI,
) {
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope,
    state: 'state-123',
    code_challenge: challenge,
    code_challenge_method: 'S256',
  })
  return getTestApp().request(`/api/auth/oauth2/authorize?${query}`, {
    headers: sessionHeaders,
  })
}

async function consent(oauthQuery: string, scope?: string) {
  const response = await getTestApp().request('/api/auth/oauth2/consent', {
    method: 'POST',
    headers: sessionRequestHeaders(),
    body: JSON.stringify({ accept: true, oauth_query: oauthQuery, scope }),
  })
  const body = await response.text()
  expect(response.ok, `consent failed: ${response.status} ${body}`).toBe(true)
  return JSON.parse(body) as { redirect: boolean; url: string }
}

async function exchange(
  clientId: string,
  code: string,
  verifier: string,
  resource: string | undefined = MCP_RESOURCE,
) {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    code,
    code_verifier: verifier,
    redirect_uri: REDIRECT_URI,
  })
  if (resource) body.set('resource', resource)
  return getTestApp().request('/api/auth/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  })
}

function refresh(clientId: string, refreshToken: string) {
  return refreshTokens(getTestApp(), clientId, refreshToken, MCP_RESOURCE)
}

function scopeClaim(accessToken: string) {
  return String(decodeJwt(accessToken)['scope']).split(' ')
}

function expiry(accessToken: string) {
  return decodeJwt(accessToken).exp!
}

async function signedConsentQuery(
  clientId: string,
  challenge: string,
  scope?: string,
) {
  const authorized = await authorize(clientId, challenge, scope)
  expect(authorized.status).toBe(302)
  const location = new URL(authorized.headers.get('location')!)
  return { location, query: location.searchParams.toString() }
}

describe('dynamic client registration', () => {
  test('registers an unauthenticated client as a public PKCE client', async () => {
    const client = await registerMcpClient()

    expect(client.client_id).toBeTruthy()
    expect(client.client_secret).toBeUndefined()
    expect(client.token_endpoint_auth_method).toBe('none')
    expect(client.grant_types).toEqual(['authorization_code'])
  })

  test('grants the scopes the MCP endpoint requires by default', async () => {
    const client = await registerMcpClient()
    expect(client.scope.split(' ').toSorted()).toEqual(REGISTERED_SCOPES)
    expect(REGISTERED_SCOPES).toEqual(
      expect.arrayContaining([
        SCOPE_BY_PERMISSION.content_read,
        SCOPE_BY_PERMISSION.content_write,
        SCOPE_BY_PERMISSION.asset_read,
        SCOPE_BY_PERMISSION.asset_write,
        OFFLINE_ACCESS_SCOPE,
      ]),
    )
  })

  test.each([
    { asked: 'every grantable scope', scope: ALL_OAUTH_SCOPES.join(' ') },
    {
      asked: 'identity scopes',
      scope: `openid profile email ${SCOPE_BY_PERMISSION.content_read}`,
    },
  ])(
    'stores the self-registered scopes when asked for $asked',
    async ({ scope }) => {
      const response = await register({
        client_name: uniqueId('scoped-client'),
        redirect_uris: [REDIRECT_URI],
        application_type: 'native',
        scope,
      })
      expect(response.status).toBe(201)
      const client = (await response.json()) as RegisteredClient
      expect(client.scope.split(' ').toSorted()).toEqual(REGISTERED_SCOPES)
    },
  )

  test('refuses a loopback redirect URI for a web client', async () => {
    const response = await register({
      client_name: uniqueId('web-client'),
      redirect_uris: [REDIRECT_URI],
    })
    expect(response.status).toBe(400)
    expect(((await response.json()) as { error?: string }).error).toBe(
      'invalid_redirect_uri',
    )
  })

  test('refuses a scope outside the permission vocabulary', async () => {
    const response = await register({
      client_name: uniqueId('greedy-client'),
      redirect_uris: [REDIRECT_URI],
      application_type: 'native',
      scope: 'root:everything',
    })
    expect(response.status).toBe(400)
  })

  test('refuses client_credentials without an authenticated registration', async () => {
    const response = await register({
      client_name: uniqueId('m2m-client'),
      redirect_uris: [REDIRECT_URI],
      application_type: 'native',
      grant_types: ['client_credentials'],
    })
    expect(response.status).toBe(400)
  })
})

describe('authorization code flow', () => {
  test('redirects an authenticated user to the configured consent page', async () => {
    const client = await registerMcpClient()
    const { location } = await signedConsentQuery(
      client.client_id,
      pkcePair().challenge,
    )

    expect(`${location.origin}${location.pathname}`).toBe(config.APP_URL)
    expect(location.searchParams.get('client_id')).toBe(client.client_id)
    expect(location.searchParams.get('scope')).toBe(
      SCOPE_BY_PERMISSION.content_read,
    )
    expect(location.searchParams.get('sig')).toBeTruthy()
  })

  test('accepts an ephemeral port on a registered localhost redirect URI', async () => {
    const response = await register({
      client_name: uniqueId('loopback-client'),
      redirect_uris: ['http://localhost/callback'],
      ...PUBLIC_NATIVE_CLIENT,
    })
    const client = (await response.json()) as RegisteredClient

    const authorized = await authorize(
      client.client_id,
      pkcePair().challenge,
      SCOPE_BY_PERMISSION.content_read,
      'http://localhost:3118/callback',
    )
    expect(authorized.status).toBe(302)
    const location = new URL(authorized.headers.get('location')!)
    expect(`${location.origin}${location.pathname}`).toBe(config.APP_URL)
    expect(location.searchParams.get('error')).toBeNull()
  })

  test('rejects an authorization request without PKCE', async () => {
    const client = await registerMcpClient()
    const query = new URLSearchParams({
      client_id: client.client_id,
      redirect_uri: REDIRECT_URI,
      response_type: 'code',
      scope: SCOPE_BY_PERMISSION.content_read,
    })
    const response = await getTestApp().request(
      `/api/auth/oauth2/authorize?${query}`,
      { headers: sessionHeaders },
    )
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toContain('error=invalid_request')
  })

  test('issues an audience-bound JWT for the MCP resource', async () => {
    const client = await registerMcpClient()
    const { verifier, challenge } = pkcePair()
    const { query } = await signedConsentQuery(client.client_id, challenge)

    const { url } = await consent(query)
    const code = new URL(url).searchParams.get('code')
    expect(code).toBeTruthy()

    const tokenResponse = await exchange(client.client_id, code!, verifier)
    expect(tokenResponse.status).toBe(200)
    const token = (await tokenResponse.json()) as { access_token: string }

    const claims = decodeJwt(token.access_token) as Record<string, unknown>
    expect(claims['iss']).toBe(config.AUTH_ISSUER)
    expect(claims['aud']).toBe(MCP_RESOURCE)
    expect(claims['azp']).toBe(client.client_id)
    expect(claims['sub']).toBeTruthy()
    expect(claims['scope']).toBe(SCOPE_BY_PERMISSION.content_read)
  })

  test('rejects a resource that is not a valid audience', async () => {
    const client = await registerMcpClient()
    const { verifier, challenge } = pkcePair()
    const { query } = await signedConsentQuery(client.client_id, challenge)
    const { url } = await consent(query)
    const code = new URL(url).searchParams.get('code')!

    const response = await exchange(
      client.client_id,
      code,
      verifier,
      'http://localhost:3000/not-registered',
    )
    expect(response.status).toBe(400)
  })

  test('rejects a mismatched PKCE verifier', async () => {
    const client = await registerMcpClient()
    const { challenge } = pkcePair()
    const { query } = await signedConsentQuery(client.client_id, challenge)
    const { url } = await consent(query)
    const code = new URL(url).searchParams.get('code')!

    const response = await exchange(client.client_id, code, pkcePair().verifier)
    expect(response.ok).toBe(false)
    const body = (await response.json()) as { access_token?: string }
    expect(body.access_token).toBeUndefined()
  })

  test('remembers consent so a second authorization is silent', async () => {
    const client = await registerMcpClient()
    const first = pkcePair()
    const { query } = await signedConsentQuery(
      client.client_id,
      first.challenge,
    )
    await consent(query)

    const second = await authorize(client.client_id, pkcePair().challenge)
    expect(second.status).toBe(302)
    const location = new URL(second.headers.get('location')!)
    expect(location.origin + location.pathname).toBe(REDIRECT_URI)
    expect(location.searchParams.get('code')).toBeTruthy()
    expect(location.searchParams.get('iss')).toBe(config.AUTH_ISSUER)
  })

  test('a denied consent returns access_denied to the client', async () => {
    const client = await registerMcpClient()
    const { query } = await signedConsentQuery(
      client.client_id,
      pkcePair().challenge,
    )
    const response = await getTestApp().request('/api/auth/oauth2/consent', {
      method: 'POST',
      headers: sessionRequestHeaders(),
      body: JSON.stringify({ accept: false, oauth_query: query }),
    })
    const { url } = (await response.json()) as { url: string }
    expect(new URL(url).searchParams.get('error')).toBe('access_denied')
  })

  test('a client may request every scope it registered with', async () => {
    const registration = await register({
      client_name: uniqueId('writer-client'),
      redirect_uris: [REDIRECT_URI],
      application_type: 'native',
      scope: ALL_OAUTH_SCOPES.join(' '),
    })
    const client = (await registration.json()) as RegisteredClient
    const query = new URLSearchParams({
      client_id: client.client_id,
      redirect_uri: REDIRECT_URI,
      response_type: 'code',
      scope: ALL_OAUTH_SCOPES.join(' '),
      code_challenge: pkcePair().challenge,
      code_challenge_method: 'S256',
    })
    const response = await getTestApp().request(
      `/api/auth/oauth2/authorize?${query}`,
      { headers: sessionHeaders },
    )
    expect(response.headers.get('location')).not.toContain('error=')
  })

  test('a client cannot authorize outside the operator-approved scopes', async () => {
    // The stored ceiling, not the registration request, is the authorize boundary.
    const registration = await register({
      client_name: uniqueId('narrow-client'),
      redirect_uris: [REDIRECT_URI],
      application_type: 'native',
      scope: SCOPE_BY_PERMISSION.content_read,
    })
    const narrow = (await registration.json()) as RegisteredClient
    const query = new URLSearchParams({
      client_id: narrow.client_id,
      redirect_uri: REDIRECT_URI,
      response_type: 'code',
      scope: `${SCOPE_BY_PERMISSION.content_read} root:everything`,
      code_challenge: pkcePair().challenge,
      code_challenge_method: 'S256',
    })
    const response = await getTestApp().request(
      `/api/auth/oauth2/authorize?${query}`,
      { headers: sessionHeaders },
    )
    expect(response.headers.get('location')).toContain(
      `The+following+scopes+are+invalid%3A+${encodeURIComponent('root:everything')}`,
    )
  })

  test.each([
    {
      refused: 'a scope outside the vocabulary',
      scope: `${SCOPE_BY_PERMISSION.content_read} root:everything`,
    },
    { refused: 'identity scopes', scope: 'openid profile email' },
  ])('refuses $refused', async ({ scope }) => {
    const client = await registerMcpClient()
    const query = new URLSearchParams({
      client_id: client.client_id,
      redirect_uri: REDIRECT_URI,
      response_type: 'code',
      scope,
      code_challenge: pkcePair().challenge,
      code_challenge_method: 'S256',
    })
    const response = await getTestApp().request(
      `/api/auth/oauth2/authorize?${query}`,
      { headers: sessionHeaders },
    )
    expect(response.headers.get('location')).toContain('error=invalid_scope')
  })
})

const OFFLINE_REQUEST = `${SCOPE_BY_PERMISSION.content_read} ${OFFLINE_ACCESS_SCOPE}`

async function grant(
  requestedScope: string,
  consentedScope?: string,
  resign: (query: string) => Promise<string> = async (query) => query,
) {
  const client = await registerMcpClient()
  const { verifier, challenge } = pkcePair()
  const { query } = await signedConsentQuery(
    client.client_id,
    challenge,
    requestedScope,
  )
  const { url } = await consent(await resign(query), consentedScope)
  const code = new URL(url).searchParams.get('code')!

  const response = await exchange(client.client_id, code, verifier)
  const body = await response.text()
  expect(response.status, `token request failed: ${body}`).toBe(200)
  return {
    clientId: client.client_id,
    token: JSON.parse(body) as TokenResponse,
  }
}

describe('refresh tokens', () => {
  test('a granted offline_access returns a refresh token', async () => {
    const { token } = await grant(OFFLINE_REQUEST)

    expect(token.refresh_token).toBeTruthy()
    expect(scopeClaim(token.access_token)).toContain(OFFLINE_ACCESS_SCOPE)
    expect(scopeClaim(token.access_token)).toContain(
      SCOPE_BY_PERMISSION.content_read,
    )
  })

  test('the same flow without offline_access returns none', async () => {
    const { token } = await grant(SCOPE_BY_PERMISSION.content_read)

    expect(token.refresh_token).toBeUndefined()
    expect(scopeClaim(token.access_token)).toEqual([
      SCOPE_BY_PERMISSION.content_read,
    ])
  })

  test('consent dropping offline_access returns none', async () => {
    // Consent rewrites the scope to exactly what it accepted, so an unticked
    // offline_access silently costs the refresh token.
    const { token } = await grant(
      OFFLINE_REQUEST,
      SCOPE_BY_PERMISSION.content_read,
    )

    expect(token.refresh_token).toBeUndefined()
    expect(scopeClaim(token.access_token)).toEqual([
      SCOPE_BY_PERMISSION.content_read,
    ])
  })

  test('exchanges for a fresh access token and rotates itself', async () => {
    const { clientId, token } = await grant(OFFLINE_REQUEST)

    const response = await refresh(clientId, token.refresh_token!)
    const body = await response.text()
    expect(response.status, `refresh failed: ${body}`).toBe(200)
    const refreshed = JSON.parse(body) as TokenResponse

    // Not compared directly: EdDSA is deterministic and `iat` has second
    // granularity, so a same-second refresh can be byte-identical.
    const claims = decodeJwt(refreshed.access_token)
    expect(claims['aud']).toBe(MCP_RESOURCE)
    expect(claims['azp']).toBe(clientId)
    expect(claims['sub']).toBe(decodeJwt(token.access_token)['sub'])
    expect(expiry(refreshed.access_token)).toBeGreaterThanOrEqual(
      expiry(token.access_token),
    )
    expect(scopeClaim(refreshed.access_token).toSorted()).toEqual(
      [SCOPE_BY_PERMISSION.content_read, OFFLINE_ACCESS_SCOPE].toSorted(),
    )
    expect(refreshed.refresh_token).toBeTruthy()
    expect(refreshed.refresh_token).not.toBe(token.refresh_token)
  })

  test('a refresh retried within the reuse interval gets the same tokens', async () => {
    const { clientId, token } = await grant(OFFLINE_REQUEST)
    const first = await refresh(clientId, token.refresh_token!)
    const rotated = (await first.json()) as TokenResponse

    const retried = await refresh(clientId, token.refresh_token!)
    expect(retried.status).toBe(200)
    expect(await retried.json()).toMatchObject({
      access_token: rotated.access_token,
      refresh_token: rotated.refresh_token,
    })
  })

  test('a rotated refresh token cannot be reused after the reuse interval', async () => {
    const { clientId, token } = await grant(OFFLINE_REQUEST)
    const first = token.refresh_token!
    expect((await refresh(clientId, first)).status).toBe(200)
    await endRefreshReuseInterval('clientId', clientId)

    const replay = await refresh(clientId, first)
    expect(replay.status).toBe(400)
    const body = (await replay.json()) as {
      error?: string
      access_token?: string
    }
    expect(body.error).toBe('invalid_grant')
    expect(body.access_token).toBeUndefined()
  })

  test('a dynamically registered client cannot use client_credentials', async () => {
    const registration = await getTestApp().request(
      '/api/auth/oauth2/register',
      {
        method: 'POST',
        headers: sessionRequestHeaders(),
        body: JSON.stringify({
          client_name: uniqueId('machine-client'),
          redirect_uris: ['https://machine.example/callback'],
          grant_types: ['client_credentials'],
          token_endpoint_auth_method: 'client_secret_post',
        }),
      },
    )
    const machine = (await registration.json()) as RegisteredClient
    expect(machine.scope.split(' ')).toContain(OFFLINE_ACCESS_SCOPE)

    const response = await getTestApp().request('/api/auth/oauth2/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: machine.client_id,
        client_secret: machine.client_secret!,
        scope: OFFLINE_ACCESS_SCOPE,
        resource: config.AUTH_AUDIENCE,
      }),
    })

    // A registration cannot award itself `clientCredentialsScopes`.
    expect(response.status).toBe(400)
    expect(((await response.json()) as { error?: string }).error).toBe(
      'unauthorized_client',
    )
  })
})

describe('widening a grant at consent', () => {
  const WIDENED = `${OFFLINE_REQUEST} ${SCOPE_BY_PERMISSION.content_write}`

  async function resignForWidened(query: string) {
    const widened = widenedAuthorizeQuery(query, WIDENED.split(' '))
    const response = await getTestApp().request(
      `/api/auth/oauth2/authorize?${widened}`,
      { headers: { ...sessionRequestHeaders(), accept: 'application/json' } },
    )
    const { url } = (await response.json()) as { url: string }
    return new URL(url).searchParams.toString()
  }

  test('grants scopes the client did not request and keeps them on refresh', async () => {
    const { clientId, token } = await grant(
      OFFLINE_REQUEST,
      WIDENED,
      resignForWidened,
    )
    expect(token.scope.split(' ')).toContain(SCOPE_BY_PERMISSION.content_write)

    const refreshed = (await (
      await refresh(clientId, token.refresh_token!)
    ).json()) as TokenResponse
    expect(scopeClaim(refreshed.access_token)).toContain(
      SCOPE_BY_PERMISSION.content_write,
    )
  })
})

describe('client scopes', () => {
  function clientScopes(
    clientId: string,
    headers: HeadersInit = sessionHeaders,
  ) {
    return getTestApp().request(
      `/api/auth/client-scopes?${new URLSearchParams({ client_id: clientId })}`,
      { headers },
    )
  }

  test('lists the scopes a client is registered for', async () => {
    const client = await registerMcpClient()

    const response = await clientScopes(client.client_id)

    expect(response.status).toBe(200)
    const { scopes } = (await response.json()) as { scopes: string[] }
    expect(scopes.toSorted()).toEqual(REGISTERED_SCOPES)
  })

  test('is empty for an unknown client', async () => {
    const response = await clientScopes(uniqueId('missing'))

    expect(await response.json()).toEqual({ scopes: [] })
  })

  test('is empty for a disabled client', async () => {
    const client = await registerMcpClient()
    const { setOauthClientDisabled } =
      await import('#lib/oauth-clients/set-disabled.js')
    await setOauthClientDisabled(getAuthPool(), client.client_id, true)

    const response = await clientScopes(client.client_id)

    expect(await response.json()).toEqual({ scopes: [] })
  })

  test('requires a session', async () => {
    const client = await registerMcpClient()

    const response = await clientScopes(client.client_id, {})

    expect(response.status).toBe(401)
  })
})

describe('authorization server metadata', () => {
  test('advertises the registration endpoint and public clients', async () => {
    const response = await getTestApp().request(
      '/.well-known/oauth-authorization-server/api/auth',
    )
    expect(response.status).toBe(200)
    const metadata = (await response.json()) as Record<string, unknown>

    expect(metadata['issuer']).toBe(config.AUTH_ISSUER)
    // Endpoint URLs follow the request's own origin (dynamic baseURL),
    // unlike `issuer`, which is pinned to AUTH_ISSUER.
    expect(metadata['registration_endpoint']).toMatch(
      /\/api\/auth\/oauth2\/register$/u,
    )
    expect(metadata['authorization_endpoint']).toMatch(
      /\/api\/auth\/oauth2\/authorize$/u,
    )
    expect(metadata['code_challenge_methods_supported']).toEqual(['S256'])
    expect(metadata['token_endpoint_auth_methods_supported']).toContain('none')
    expect(metadata['grant_types_supported']).toContain('authorization_code')
  })

  test('advertises offline_access so clients know they may ask for one', async () => {
    // The MCP client only requests offline_access when it's advertised here;
    // otherwise the refresh grant is unreachable.
    const response = await getTestApp().request(
      '/.well-known/oauth-authorization-server/api/auth',
    )
    const metadata = (await response.json()) as Record<string, unknown>

    expect(metadata['scopes_supported']).toContain(OFFLINE_ACCESS_SCOPE)
    expect(metadata['grant_types_supported']).toContain('refresh_token')
  })

  test('is readable cross-origin', async () => {
    const response = await getTestApp().request(
      '/.well-known/oauth-authorization-server/api/auth',
      { headers: { origin: 'https://claude.ai' } },
    )
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })

  test('serves an OpenID configuration so apps can sign users in', async () => {
    const response = await getTestApp().request(
      '/api/auth/.well-known/openid-configuration',
    )
    expect(response.status).toBe(200)
    const metadata = (await response.json()) as Record<string, unknown>

    expect(metadata['scopes_supported']).toEqual(
      expect.arrayContaining(['openid', 'profile', 'email']),
    )
    expect(metadata['userinfo_endpoint']).toMatch(
      /\/api\/auth\/oauth2\/userinfo$/u,
    )
    expect(metadata['claims_supported']).toEqual(
      expect.arrayContaining(['sub', 'email', 'name']),
    )
  })
})

describe('OAuth endpoint CORS', () => {
  // Browser-based MCP clients (Inspector etc.) run registration and token
  // exchange from origins we can't enumerate; those endpoints authenticate
  // with client credentials, never cookies.
  test('registration is readable cross-origin', async () => {
    const response = await getTestApp().request('/api/auth/oauth2/register', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://inspector.example',
      },
      body: JSON.stringify({
        client_name: uniqueId('cors-client'),
        redirect_uris: [REDIRECT_URI],
        application_type: 'native',
      }),
    })
    expect(response.ok).toBe(true)
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })

  test('token endpoint answers preflight for any origin', async () => {
    const response = await getTestApp().request('/api/auth/oauth2/token', {
      method: 'OPTIONS',
      headers: {
        origin: 'https://inspector.example',
        'access-control-request-method': 'POST',
      },
    })
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
    expect(response.headers.get('access-control-allow-credentials')).toBeNull()
  })

  test('consent stays unreadable from unlisted origins', async () => {
    const response = await getTestApp().request('/api/auth/oauth2/consent', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://inspector.example',
      },
      body: JSON.stringify({ accept: false }),
    })
    expect(response.headers.get('access-control-allow-origin')).toBeNull()
  })

  test('trusted origins keep credentialed CORS on cookie routes', async () => {
    const trusted = config.TRUSTED_ORIGINS[0]!
    const response = await getTestApp().request('/api/auth/get-session', {
      headers: { origin: trusted },
    })
    expect(response.headers.get('access-control-allow-origin')).toBe(trusted)
    expect(response.headers.get('access-control-allow-credentials')).toBe(
      'true',
    )
  })
})

describe('admin-created app clients', () => {
  const APP_REDIRECT = 'https://app.example.com/callback'

  async function createApp(overrides: Record<string, unknown> = {}) {
    const { createAuthorizationCodeClient } =
      await import('#lib/oauth-clients/create-client.js')
    return createAuthorizationCodeClient(getAuthPool(), {
      clientId: uniqueId('app'),
      redirectUris: [APP_REDIRECT],
      scopes: ['openid', 'profile', 'email'],
      ...overrides,
    })
  }

  async function appExchange(
    clientId: string,
    clientSecret: string | null,
    code: string,
    verifier: string,
  ) {
    const params = {
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      redirect_uri: APP_REDIRECT,
    }
    if (clientSecret) {
      return requestClientToken(
        getTestApp(),
        { clientId, clientSecret },
        params,
      )
    }
    return getTestApp().request('/api/auth/oauth2/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...params, client_id: clientId }),
    })
  }

  test('signs a user in and answers userinfo without granting any permission', async () => {
    const { clientId, clientSecret } = await createApp()
    const { verifier, challenge } = pkcePair()
    const authorized = await authorize(
      clientId,
      challenge,
      'openid profile email',
      APP_REDIRECT,
    )
    expect(authorized.status).toBe(302)
    const query = new URL(
      authorized.headers.get('location')!,
    ).searchParams.toString()
    const granted = await consent(query, 'openid profile email')
    const code = new URL(granted.url).searchParams.get('code')!

    const token = await appExchange(clientId, clientSecret, code, verifier)
    expect(token.status).toBe(200)
    const issued = (await token.json()) as { access_token: string }

    const pictureId = randomUUID()
    await getAuthPool().query(`update "user" set image = $1 where email = $2`, [
      pictureId,
      sessionEmail,
    ])
    const userInfo = await getTestApp().request('/api/auth/oauth2/userinfo', {
      headers: { authorization: `Bearer ${issued.access_token}` },
    })
    expect(userInfo.status).toBe(200)
    expect(await userInfo.json()).toMatchObject({
      email: sessionEmail,
      picture: new URL(`/api/avatars/${pictureId}`, config.AUTH_AUDIENCE).href,
    })

    const { permissionsForScopeString } =
      await import('@rblocks/core/auth-actions')
    expect(permissionsForScopeString('openid profile email')).toEqual([])
  })

  test('narrows a request for more than the client was created with to its scopes', async () => {
    const { clientId, clientSecret } = await createApp({
      scopes: [
        SCOPE_BY_PERMISSION.content_read,
        SCOPE_BY_PERMISSION.asset_read,
      ],
    })
    const { verifier, challenge } = pkcePair()
    const authorized = await authorize(
      clientId,
      challenge,
      [...ALL_OAUTH_SCOPES, OFFLINE_ACCESS_SCOPE].join(' '),
      APP_REDIRECT,
    )
    expect(authorized.status).toBe(302)
    const query = new URL(
      authorized.headers.get('location')!,
    ).searchParams.toString()
    const granted = await consent(query)
    const code = new URL(granted.url).searchParams.get('code')!

    const token = await appExchange(clientId, clientSecret, code, verifier)
    const issued = (await token.json()) as { scope: string }
    expect(issued.scope.split(' ').toSorted()).toEqual(
      [
        SCOPE_BY_PERMISSION.asset_read,
        SCOPE_BY_PERMISSION.content_read,
      ].toSorted(),
    )
  })

  test('refuses a redirect URI the client was not created with', async () => {
    const { clientId } = await createApp()
    const { challenge } = pkcePair()
    const authorized = await authorize(
      clientId,
      challenge,
      'openid',
      'https://evil.example.com/callback',
    )
    expect(authorized.status).toBe(302)
    expect(authorized.headers.get('location')).toContain('error')
  })

  test('requires PKCE', async () => {
    const { clientId } = await createApp()
    const query = new URLSearchParams({
      client_id: clientId,
      redirect_uri: APP_REDIRECT,
      response_type: 'code',
      scope: 'openid',
      state: 'state-123',
    })
    const authorized = await getTestApp().request(
      `/api/auth/oauth2/authorize?${query}`,
      { headers: sessionHeaders },
    )
    const location = authorized.headers.get('location') ?? ''
    expect(location.toLowerCase()).toContain('pkce')
  })

  test('skipConsent hands back a code without asking', async () => {
    const { clientId } = await createApp({ skipConsent: true })
    const { challenge } = pkcePair()
    const authorized = await authorize(
      clientId,
      challenge,
      'openid',
      APP_REDIRECT,
    )
    expect(authorized.status).toBe(302)
    const location = new URL(authorized.headers.get('location')!)
    expect(location.origin + location.pathname).toBe(APP_REDIRECT)
    expect(location.searchParams.get('code')).toBeTruthy()
  })

  test('cannot mint a machine token', async () => {
    const { clientId, clientSecret } = await createApp()
    const response = await requestClientToken(
      getTestApp(),
      { clientId, clientSecret: clientSecret! },
      { grant_type: 'client_credentials', scope: 'openid' },
    )
    expect(response.status).not.toBe(200)
  })
})
