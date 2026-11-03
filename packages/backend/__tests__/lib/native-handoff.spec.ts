import {
  ALL_OAUTH_SCOPES,
  NATIVE_APP_CLIENT_ID,
  NATIVE_APP_REDIRECT_URI,
  NATIVE_APP_SCOPES,
  NATIVE_HANDOFF_MINT_PATH,
  NATIVE_HANDOFF_REDEEM_PATH,
  SCOPE_BY_PERMISSION,
} from '@rblocks/core/auth-actions'
import { decodeJwt } from 'jose'
import { createHash } from 'node:crypto'
import { afterEach, beforeAll, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { updateAuthSettings } from '#lib/auth-settings.js'
import { SESSION_TOKEN_COOKIE } from '#lib/auth.js'
import { ensureNativeAppClient } from '#lib/oauth-clients/ensure-client.js'

import {
  authorizeWithPkce,
  bearerHeaders,
  fetchDelegatedToken,
  type UserTokenResponse,
} from '../helpers/oauth.js'
import {
  errorCode,
  getAuthPool,
  getTestApp,
  postGraphQL,
  setup,
  setUserRole,
  signedInUser,
} from '../helpers/utils.js'

setup()

const AUTH_PATH = '/api/auth'
const SITE = config.TRUSTED_ORIGINS[0]!
const OTHER_SITE = config.TRUSTED_ORIGINS[1]!
const LANDING = `${SITE}/editor`

interface NativeSignIn {
  userId: string
  loginHeaders: Headers
  tokens: UserTokenResponse
}

beforeAll(() => ensureNativeAppClient(getAuthPool()))

async function nativeSignIn(role?: string): Promise<NativeSignIn> {
  const { userId, headers } = await signedInUser('handoff')
  if (role) await setUserRole(userId, role)
  const tokens = await authorizeWithPkce(getTestApp(), headers, {
    clientId: NATIVE_APP_CLIENT_ID,
    redirectUri: NATIVE_APP_REDIRECT_URI,
    scope: NATIVE_APP_SCOPES.join(' '),
  })
  return { userId, loginHeaders: headers, tokens }
}

function mint(accessToken: string | null, site = SITE) {
  return getTestApp().request(`${AUTH_PATH}${NATIVE_HANDOFF_MINT_PATH}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(accessToken ? bearerHeaders(accessToken) : {}),
    },
    body: JSON.stringify({ site }),
  })
}

async function mintedCode(accessToken: string, site = SITE) {
  const response = await mint(accessToken, site)
  expect(response.status).toBe(200)
  const { code } = (await response.json()) as { code: string }
  return code
}

function redeem(code: string, redirect = LANDING, headers?: Headers) {
  const query = new URLSearchParams({ code, redirect })
  return getTestApp().request(
    `${AUTH_PATH}${NATIVE_HANDOFF_REDEEM_PATH}?${query.toString()}`,
    { headers },
  )
}

function handoffIdentifier(code: string) {
  return `native-handoff:${createHash('sha256').update(code).digest('base64url')}`
}

function sessionCookie(response: Response) {
  return response.headers
    .getSetCookie()
    .find((entry) => entry.startsWith(`${SESSION_TOKEN_COOKIE}=`))
}

async function handedOffCookie(accessToken: string) {
  const response = await redeem(await mintedCode(accessToken))
  expect(response.status).toBe(303)
  const cookie = sessionCookie(response)
  expect(cookie).toBeDefined()
  return cookie!.split(';')[0]!
}

async function currentUserId(cookie: string) {
  const response = await postGraphQL({
    query: '{ currentUserId }',
    headers: { cookie },
  })
  if (response.status !== 200) return response.status
  const { data } = (await response.json()) as {
    data?: { currentUserId: string | null }
  }
  return data?.currentUserId ?? null
}

async function handedOffSessions(userId: string) {
  const { rows } = await getAuthPool().query<{
    grantClientId: string
    grantSessionId: string
    grantScope: string
  }>(
    `select "grantClientId", "grantSessionId", "grantScope"
       from "session" where "userId" = $1 and "grantClientId" is not null`,
    [userId],
  )
  return rows
}

function tokenRequest(body: Record<string, string>) {
  return getTestApp().request(`${AUTH_PATH}/oauth2/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: NATIVE_APP_CLIENT_ID, ...body }),
  })
}

function refresh(refreshToken: string) {
  return tokenRequest({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    resource: config.AUTH_AUDIENCE,
  })
}

function revoke(refreshToken: string) {
  return getTestApp().request(`${AUTH_PATH}/oauth2/revoke`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: NATIVE_APP_CLIENT_ID,
      token: refreshToken,
      token_type_hint: 'refresh_token',
    }),
  })
}

describe('minting a handoff code', () => {
  test('stores only a hash of the single-use code, for a minute', async () => {
    const { tokens } = await nativeSignIn()
    const response = await mint(tokens.access_token)

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const { code, expiresAt } = (await response.json()) as {
      code: string
      expiresAt: number
    }
    expect(expiresAt - Date.now() / 1000).toBeCloseTo(60, -1)

    const { rows } = await getAuthPool().query<{ value: string; ttl: string }>(
      `select value, extract(epoch from "expiresAt" - now()) as ttl
         from "verification" where identifier = $1`,
      [handoffIdentifier(code)],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]!.value).not.toContain(code)
    expect(Number(rows[0]!.ttl)).toBeCloseTo(60, -1)
  })

  test('needs an access token', async () => {
    const { loginHeaders } = await nativeSignIn()
    const response = await getTestApp().request(
      `${AUTH_PATH}${NATIVE_HANDOFF_MINT_PATH}`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: loginHeaders.get('cookie')!,
        },
        body: JSON.stringify({ site: SITE }),
      },
    )
    expect(response.status).toBe(401)
    expect((await mint('not-a-token')).status).toBe(401)
  })

  test('is refused to any other application', async () => {
    const { loginHeaders } = await nativeSignIn()
    const { accessToken } = await fetchDelegatedToken(
      getTestApp(),
      loginHeaders,
      {
        scope: SCOPE_BY_PERMISSION.content_read,
        grantableScopes: ALL_OAUTH_SCOPES,
      },
    )
    expect((await mint(accessToken)).status).toBe(403)
  })

  test('is refused for a site that is not a trusted origin', async () => {
    const { tokens } = await nativeSignIn()
    const response = await mint(tokens.access_token, 'https://elsewhere.test')
    expect(response.status).toBe(403)
  })

  test('is refused once the user is banned', async () => {
    const { userId, tokens } = await nativeSignIn()
    await getAuthPool().query(`update "user" set banned = true where id = $1`, [
      userId,
    ])
    expect((await mint(tokens.access_token)).status).toBe(401)
  })

  describe('while a second factor is required', () => {
    afterEach(() =>
      updateAuthSettings(getAuthPool(), { secondFactorRequired: false }),
    )

    test('is refused until the user enrols one', async () => {
      const { tokens } = await nativeSignIn()
      await updateAuthSettings(getAuthPool(), { secondFactorRequired: true })
      expect((await mint(tokens.access_token)).status).toBe(401)
    })
  })
})

describe('redeeming a handoff code', () => {
  test('signs the web view in and redirects into the site', async () => {
    const { userId, tokens } = await nativeSignIn()
    const response = await redeem(await mintedCode(tokens.access_token))

    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe(LANDING)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('referrer-policy')).toBe('no-referrer')
    const attributes = sessionCookie(response)!
      .split(';')
      .slice(1)
      .map((attribute) => attribute.trim().toLowerCase())
    expect(attributes).toEqual(
      expect.arrayContaining(['httponly', 'samesite=lax', 'path=/api']),
    )

    expect(await handedOffSessions(userId)).toEqual([
      {
        grantClientId: NATIVE_APP_CLIENT_ID,
        grantSessionId: decodeJwt(tokens.access_token)['sid'],
        grantScope: tokens.scope,
      },
    ])
  })

  test('authenticates GraphQL as the user', async () => {
    const { userId, tokens } = await nativeSignIn()
    const cookie = await handedOffCookie(tokens.access_token)
    expect(await currentUserId(cookie)).toBe(userId)
  })

  test('works once', async () => {
    const { tokens } = await nativeSignIn()
    const code = await mintedCode(tokens.access_token)
    expect((await redeem(code)).status).toBe(303)
    expect((await redeem(code)).status).toBe(400)
  })

  test('is refused once the code expired', async () => {
    const { tokens } = await nativeSignIn()
    const code = await mintedCode(tokens.access_token)
    await getAuthPool().query(
      `update "verification" set "expiresAt" = now() - interval '1 second'
        where identifier = $1`,
      [handoffIdentifier(code)],
    )
    expect((await redeem(code)).status).toBe(400)
  })

  test('is refused for a redirect off the site the code was minted for', async () => {
    const { tokens } = await nativeSignIn()
    const code = await mintedCode(tokens.access_token)
    const response = await redeem(code, `${OTHER_SITE}/editor`)
    expect(response.status).toBe(400)
    expect(sessionCookie(response)).toBeUndefined()
  })

  test('is refused once the user is banned', async () => {
    const { userId, tokens } = await nativeSignIn()
    const code = await mintedCode(tokens.access_token)
    await getAuthPool().query(`update "user" set banned = true where id = $1`, [
      userId,
    ])
    const response = await redeem(code)
    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ code: 'BANNED_USER' })
  })

  test('is refused once the app signed out', async () => {
    const { userId, tokens } = await nativeSignIn()
    const code = await mintedCode(tokens.access_token)
    expect((await revoke(tokens.refresh_token!)).status).toBe(200)

    const response = await redeem(code)
    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ code: 'GRANT_ENDED' })
    expect(await handedOffSessions(userId)).toEqual([])
  })

  test('is refused when another site sends the browser to it', async () => {
    const { tokens } = await nativeSignIn()
    const code = await mintedCode(tokens.access_token)
    const followed = await redeem(
      code,
      LANDING,
      new Headers({ 'sec-fetch-site': 'cross-site' }),
    )
    expect(followed.status).toBe(403)
    expect(sessionCookie(followed)).toBeUndefined()

    const opened = await redeem(
      code,
      LANDING,
      new Headers({ 'sec-fetch-site': 'none' }),
    )
    expect(opened.status).toBe(303)
  })

  test('keeps the sign-in the grant came from, in a browser holding it', async () => {
    const { userId, loginHeaders, tokens } = await nativeSignIn()
    const code = await mintedCode(tokens.access_token)
    expect((await redeem(code, LANDING, loginHeaders)).status).toBe(303)
    expect(await handedOffSessions(userId)).toHaveLength(1)
  })
})

describe('a handed-off session', () => {
  test("holds no more than the app's scopes, even for an admin", async () => {
    const { loginHeaders, tokens } = await nativeSignIn('admin')
    const cookie = await handedOffCookie(tokens.access_token)

    const session = await getTestApp().request(`${AUTH_PATH}/get-session`, {
      headers: { cookie },
    })
    const { permissions } = (await session.json()) as { permissions: string[] }
    expect(permissions).toContain('content_write')
    expect(permissions).not.toContain('user_manage')

    const authSettings = async (headers: Headers | Record<string, string>) => {
      const response = await postGraphQL({
        query: '{ currentAuthSettings { passwordSignInEnabled } }',
        headers,
      })
      return (await response.json()) as { errors?: unknown[] }
    }
    expect((await authSettings(loginHeaders)).errors).toBeUndefined()
    expect(errorCode((await authSettings({ cookie })).errors)).toBe('FORBIDDEN')
  })

  test('cannot reach account routes', async () => {
    const { tokens } = await nativeSignIn()
    const cookie = await handedOffCookie(tokens.access_token)
    const response = await getTestApp().request(`${AUTH_PATH}/list-sessions`, {
      headers: { cookie },
    })
    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ code: 'HANDED_OFF_SESSION' })
  })

  test('survives the app refreshing its tokens', async () => {
    const { userId, tokens } = await nativeSignIn()
    const cookie = await handedOffCookie(tokens.access_token)

    const refreshed = await refresh(tokens.refresh_token!)
    expect(refreshed.status).toBe(200)
    expect(await currentUserId(cookie)).toBe(userId)
  })

  test('never outlasts the refresh token of its grant', async () => {
    const { userId, tokens } = await nativeSignIn()
    const code = await mintedCode(tokens.access_token)
    await getAuthPool().query(
      `update "oauthRefreshToken" set "expiresAt" = now() + interval '1 hour'
        where "userId" = $1`,
      [userId],
    )
    const withinGrant = async () => {
      const { rows } = await getAuthPool().query<{ within: boolean }>(
        `select s."expiresAt" <= r."expiresAt" as within
           from "session" s
           join "oauthRefreshToken" r on r."sessionId" = s."grantSessionId"
          where s."userId" = $1 and s."grantClientId" is not null`,
        [userId],
      )
      return rows
    }

    expect((await redeem(code)).status).toBe(303)
    expect(await withinGrant()).toEqual([{ within: true }])
    await getAuthPool().query(
      `update "session" set "expiresAt" = now() + interval '7 days'
        where "userId" = $1 and "grantClientId" is not null`,
      [userId],
    )
    expect(await withinGrant()).toEqual([{ within: true }])
  })

  test('ends when the app revokes its refresh token', async () => {
    const { userId, tokens } = await nativeSignIn()
    const cookie = await handedOffCookie(tokens.access_token)

    expect((await revoke(tokens.refresh_token!)).status).toBe(200)
    expect(await handedOffSessions(userId)).toEqual([])
    expect(await currentUserId(cookie)).toBe(401)
  })

  test('ends when a rotated refresh token is replayed', async () => {
    const { userId, tokens } = await nativeSignIn()
    const cookie = await handedOffCookie(tokens.access_token)
    expect((await refresh(tokens.refresh_token!)).status).toBe(200)

    expect((await refresh(tokens.refresh_token!)).status).toBe(400)
    expect(await handedOffSessions(userId)).toEqual([])
    expect(await currentUserId(cookie)).toBe(401)
  })

  test("ends when the user's grant to the app is revoked", async () => {
    const { userId, tokens } = await nativeSignIn()
    const cookie = await handedOffCookie(tokens.access_token)

    await getDbPool().query('select app_private.revoke_oauth_grant($1, $2)', [
      userId,
      NATIVE_APP_CLIENT_ID,
    ])
    expect(await currentUserId(cookie)).toBe(401)
  })

  test('ends with the sign-in its grant came from', async () => {
    const { userId, tokens } = await nativeSignIn()
    await handedOffCookie(tokens.access_token)

    await getAuthPool().query(`delete from "session" where id = $1`, [
      decodeJwt(tokens.access_token)['sid'],
    ])
    expect(await handedOffSessions(userId)).toEqual([])
  })
})
