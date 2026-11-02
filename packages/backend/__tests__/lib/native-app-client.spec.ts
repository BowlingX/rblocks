import {
  NATIVE_APP_CLIENT_ID,
  NATIVE_APP_REDIRECT_URI,
  NATIVE_APP_SCOPES,
  SCOPE_BY_PERMISSION,
} from '@rblocks/core/auth-actions'
import { decodeJwt } from 'jose'
import { beforeAll, describe, expect, test } from 'vitest'

import { ensureNativeAppClient } from '#lib/oauth-clients/ensure-client.js'

import { authorizeWithPkce } from '../helpers/oauth.js'
import {
  getAuthPool,
  getTestApp,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

const EDITING_SCOPE = NATIVE_APP_SCOPES.join(' ')

let loginHeaders: Headers

beforeAll(async () => {
  ;({ headers: loginHeaders } = await signedInUser('native-client'))
})

function signIn(scope = EDITING_SCOPE) {
  return authorizeWithPkce(getTestApp(), loginHeaders, {
    clientId: NATIVE_APP_CLIENT_ID,
    redirectUri: NATIVE_APP_REDIRECT_URI,
    scope,
  })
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
              "clientCredentialsScopes", "skipConsent"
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
      skipConsent: true,
    })
  })
})

describe('signing in to the native client', () => {
  beforeAll(() => ensureNativeAppClient(getAuthPool()))

  test('skips consent and issues a refresh token', async () => {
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

  test('shows the consent screen once the owner turns it on', async () => {
    await expect(
      ensureNativeAppClient(getAuthPool(), { skipConsent: false }),
    ).resolves.toBe(true)
    try {
      const query = new URLSearchParams({
        client_id: NATIVE_APP_CLIENT_ID,
        redirect_uri: NATIVE_APP_REDIRECT_URI,
        response_type: 'code',
        scope: EDITING_SCOPE,
        code_challenge: 'x'.repeat(43),
        code_challenge_method: 'S256',
      })
      const authorized = await getTestApp().request(
        `/api/auth/oauth2/authorize?${query.toString()}`,
        { headers: loginHeaders },
      )
      expect(authorized.headers.get('location')).not.toMatch(
        NATIVE_APP_REDIRECT_URI,
      )
      await expect(signIn()).resolves.toMatchObject({
        refresh_token: expect.any(String),
      })
    } finally {
      await ensureNativeAppClient(getAuthPool())
    }
  })
})
