import {
  NATIVE_APP_CLIENT_ID,
  NATIVE_APP_REDIRECT_URI,
  NATIVE_APP_SCOPES,
  SCOPE_BY_PERMISSION,
} from '@rblocks/core/auth-actions'
import { decodeJwt } from 'jose'
import { beforeAll, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { createAuthorizationCodeClient } from '#lib/oauth-clients/create-client.js'
import {
  ensureNativeAppClient,
  nativeClientProblem,
} from '#lib/oauth-clients/ensure-client.js'

import {
  authorizationLocation,
  disableOAuthClient,
  NATIVE_AUTHORIZATION,
  nativeAppSignIn,
} from '../helpers/oauth.js'
import {
  getAuthPool,
  getTestApp,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

const EDITING_SCOPE = NATIVE_APP_SCOPES.join(' ')

async function signIn(scope = EDITING_SCOPE) {
  const { headers } = await signedInUser('native-client')
  return nativeAppSignIn(getTestApp(), headers, scope)
}

/** Where the authorization endpoint sends a person who never signed in to the editor. */
async function firstAuthorization() {
  const { headers } = await signedInUser('native-client')
  return authorizationLocation(getTestApp(), headers, NATIVE_AUTHORIZATION)
}

describe('ensureNativeAppClient', () => {
  test('creates the client once, then leaves it alone', async () => {
    await expect(ensureNativeAppClient(getAuthPool())).resolves.toBe(true)
    await expect(ensureNativeAppClient(getAuthPool())).resolves.toBe(false)
  })

  test('stores a public PKCE client for the native redirect', async () => {
    await ensureNativeAppClient(getAuthPool())
    const { rows } = await getAuthPool().query(
      `select "clientSecret", "tokenEndpointAuthMethod", "requirePKCE",
              "applicationType", "redirectUris", scopes, "grantTypes",
              "clientCredentialsScopes", "skipConsent", metadata
         from "oauthClient" where "clientId" = $1`,
      [NATIVE_APP_CLIENT_ID],
    )
    expect(rows[0]).toEqual({
      clientSecret: null,
      tokenEndpointAuthMethod: 'none',
      requirePKCE: true,
      applicationType: 'native',
      redirectUris: [NATIVE_APP_REDIRECT_URI],
      scopes: NATIVE_APP_SCOPES,
      grantTypes: ['authorization_code', 'refresh_token'],
      clientCredentialsScopes: [],
      skipConsent: false,
      metadata: { provisioned: true, sessionHandoff: true },
    })
  })

  test('turns session handoff back on for a client stored without it', async () => {
    await ensureNativeAppClient(getAuthPool())
    await getAuthPool().query(
      `update "oauthClient" set metadata = '{"provisioned": true}' where "clientId" = $1`,
      [NATIVE_APP_CLIENT_ID],
    )
    await expect(ensureNativeAppClient(getAuthPool())).resolves.toBe(true)
    const { rows } = await getAuthPool().query<{ metadata: unknown }>(
      `select metadata from "oauthClient" where "clientId" = $1`,
      [NATIVE_APP_CLIENT_ID],
    )
    expect(rows[0]?.metadata).toEqual({
      provisioned: true,
      sessionHandoff: true,
    })
  })
})

describe('nativeClientProblem', () => {
  const appClient = (
    applicationType: 'web' | 'native',
    sessionHandoff = false,
  ) =>
    createAuthorizationCodeClient(getAuthPool(), {
      applicationType,
      confidential: false,
      sessionHandoff,
      redirectUris: [
        applicationType === 'native'
          ? 'com.example.app:/oauth/callback'
          : 'https://app.example.com/callback',
      ],
    }).then(({ clientId }) => clientId)

  test('names what keeps a client from serving the native app', async () => {
    const pool = getAuthPool()
    expect(await nativeClientProblem(pool, 'missing.client')).toBe(
      'does not exist',
    )
    expect(await nativeClientProblem(pool, await appClient('web'))).toBe(
      'is no native app client',
    )
    expect(await nativeClientProblem(pool, await appClient('native'))).toBe(
      'has no Session handoff',
    )
    const disabled = await appClient('native', true)
    await disableOAuthClient(disabled)
    expect(await nativeClientProblem(pool, disabled)).toBe('is disabled')
    expect(
      await nativeClientProblem(pool, await appClient('native', true)),
    ).toBeNull()
  })
})

describe('signing in to the native client', () => {
  beforeAll(() => ensureNativeAppClient(getAuthPool()))

  test('asks for consent, then issues a refresh token', async () => {
    expect(await firstAuthorization()).not.toMatch(NATIVE_APP_REDIRECT_URI)

    const tokens = await signIn()
    expect(tokens.refresh_token).toBeTruthy()
    expect(tokens.scope.split(' ').toSorted()).toEqual(
      NATIVE_APP_SCOPES.toSorted(),
    )
    expect(decodeJwt(tokens.access_token)).toMatchObject({
      azp: NATIVE_APP_CLIENT_ID,
      sid: expect.any(String),
    })
  })

  test('never grants a scope beyond the editing set', async () => {
    const tokens = await signIn(
      `${EDITING_SCOPE} ${SCOPE_BY_PERMISSION.user_manage}`,
    )
    expect(tokens.scope.split(' ')).not.toContain(
      SCOPE_BY_PERMISSION.user_manage,
    )
  })

  test("passes the app's ui_locales on to the sign-in page", async () => {
    const signInPage = new URL(
      await authorizationLocation(getTestApp(), new Headers(), {
        ...NATIVE_AUTHORIZATION,
        uiLocales: 'de',
      }),
    )
    expect(signInPage.href.startsWith(config.APP_URL)).toBe(true)
    expect(signInPage.searchParams.get('ui_locales')).toBe('de')
    expect(signInPage.searchParams.get('sig')).toBeTruthy()
  })

  test('skips the consent screen once the owner opts in', async () => {
    await expect(
      ensureNativeAppClient(getAuthPool(), { skipConsent: true }),
    ).resolves.toBe(true)
    try {
      expect(await firstAuthorization()).toMatch(NATIVE_APP_REDIRECT_URI)
    } finally {
      await ensureNativeAppClient(getAuthPool())
    }
  })
})
