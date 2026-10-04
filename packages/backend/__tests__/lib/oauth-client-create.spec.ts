import {
  MACHINE_CLIENT_SCOPES,
  SCOPE_BY_PERMISSION,
} from '@rblocks/core/auth-actions'
import { describe, expect, test } from 'vitest'

import {
  createAuthorizationCodeClient,
  createClientCredentialsClient,
} from '#lib/oauth-clients/create-client.js'
import { ClientFieldError } from '#lib/oauth-clients/errors.js'
import { assertValidScopes } from '#lib/oauth-clients/scopes.js'
import { hashClientSecret } from '#lib/oauth-secret.js'

import { fetchClientCredentialsToken } from '../helpers/oauth.js'
import {
  createTestUser,
  getAuthPool,
  getTestApp,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

describe('createClientCredentialsClient', () => {
  test('stores a supplied secret instead of generating one', async () => {
    const clientId = uniqueId('cli-oauth')
    const clientSecret = 'provisioned-by-the-chart'

    const result = await createClientCredentialsClient(getAuthPool(), {
      clientId,
      clientSecret,
    })

    expect(result.clientSecret).toBe(clientSecret)
    const { rows } = await getAuthPool().query<{ clientSecret: string }>(
      `select "clientSecret" from "oauthClient" where "clientId" = $1`,
      [clientId],
    )
    expect(rows[0]?.clientSecret).toBe(await hashClientSecret(clientSecret))
  })

  test('creates a client with hashed secret and machine-to-machine defaults', async () => {
    const clientId = uniqueId('cli-oauth')

    const result = await createClientCredentialsClient(getAuthPool(), {
      clientId,
    })

    expect(result.created).toBe(true)
    expect(result.clientId).toBe(clientId)
    expect(result.clientSecret.length).toBeGreaterThanOrEqual(43)

    const { rows } = await getAuthPool().query(
      `select "clientSecret", "grantTypes", "responseTypes",
              "tokenEndpointAuthMethod", scopes, "redirectUris", disabled, name
         from "oauthClient" where "clientId" = $1`,
      [clientId],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].clientSecret).toBe(
      await hashClientSecret(result.clientSecret),
    )
    expect(rows[0].grantTypes).toEqual(['client_credentials'])
    expect(rows[0].responseTypes).toEqual(['code'])
    expect(rows[0].tokenEndpointAuthMethod).toBe('client_secret_basic')
    expect(rows[0].scopes).toEqual(MACHINE_CLIENT_SCOPES)
    expect(rows[0].redirectUris).toEqual([])
    expect(rows[0].disabled).toBe(false)
    expect(rows[0].name).toBe(clientId)
  })

  test('generates a client id when not provided', async () => {
    const result = await createClientCredentialsClient(getAuthPool())

    expect(result.created).toBe(true)
    expect(result.clientId.length).toBeGreaterThanOrEqual(22)
  })

  test('replaces the secret, name and scopes of an existing client on request', async () => {
    const clientId = uniqueId('cli-oauth-replace')
    const first = await createClientCredentialsClient(getAuthPool(), {
      clientId,
    })
    const second = await createClientCredentialsClient(getAuthPool(), {
      clientId,
      name: 'renamed',
      scopes: [SCOPE_BY_PERMISSION.publish_read],
      replace: true,
    })

    expect(second.created).toBe(false)
    expect(second.clientSecret).not.toBe(first.clientSecret)
    const { rows } = await getAuthPool().query(
      `select "clientSecret", name, scopes, "clientCredentialsScopes"
         from "oauthClient" where "clientId" = $1`,
      [clientId],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].clientSecret).toBe(
      await hashClientSecret(second.clientSecret),
    )
    expect(rows[0].name).toBe('renamed')
    expect(rows[0].scopes).toEqual([SCOPE_BY_PERMISSION.publish_read])
    expect(rows[0].clientCredentialsScopes).toEqual([
      SCOPE_BY_PERMISSION.publish_read,
    ])
  })

  test('replaces an app client on request, so the returned secret is the stored one', async () => {
    const clientId = uniqueId('cli-app-replace')
    const app = {
      clientId,
      redirectUris: ['https://app.example.com/callback'],
    }
    await createAuthorizationCodeClient(getAuthPool(), app)
    const replaced = await createAuthorizationCodeClient(getAuthPool(), {
      ...app,
      name: 'Renamed app',
      replace: true,
    })

    expect(replaced.created).toBe(false)
    const { rows } = await getAuthPool().query(
      `select "clientSecret", name from "oauthClient" where "clientId" = $1`,
      [clientId],
    )
    expect(rows[0].clientSecret).toBe(
      await hashClientSecret(replaced.clientSecret!),
    )
    expect(rows[0].name).toBe('Renamed app')
  })

  test('does not overwrite an existing client', async () => {
    const clientId = uniqueId('cli-oauth-dup')

    const first = await createClientCredentialsClient(getAuthPool(), {
      clientId,
    })
    const second = await createClientCredentialsClient(getAuthPool(), {
      clientId,
    })

    expect(second.created).toBe(false)

    const { rows } = await getAuthPool().query(
      `select "clientSecret" from "oauthClient" where "clientId" = $1`,
      [clientId],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].clientSecret).toBe(
      await hashClientSecret(first.clientSecret),
    )
  })

  test('refuses the id of a user account as a client id taken', async () => {
    const { id } = await createTestUser(`${uniqueId('taken')}@example.com`)

    await expect(
      createClientCredentialsClient(getAuthPool(), { clientId: id }),
    ).rejects.toThrow(ClientFieldError)
  })

  test('generated secret authenticates at the token endpoint', async () => {
    const result = await createClientCredentialsClient(getAuthPool(), {
      clientId: uniqueId('cli-oauth-token'),
      scopes: [SCOPE_BY_PERMISSION.publish_read],
    })

    const token = await fetchClientCredentialsToken(getTestApp(), {
      clientId: result.clientId,
      clientSecret: result.clientSecret,
    })

    expect(token.access_token).toBeTruthy()
    expect(token.scope).toContain(SCOPE_BY_PERMISSION.publish_read)
  })

  test('rejects unknown or empty scopes', () => {
    expect(() => assertValidScopes(['bogus:scope'])).toThrow('bogus:scope')
    expect(() => assertValidScopes([])).toThrow('At least one scope')
  })
})
