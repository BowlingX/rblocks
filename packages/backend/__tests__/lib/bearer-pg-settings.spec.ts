import {
  ALL_OAUTH_SCOPES,
  MACHINE_CLIENT_SCOPES,
  SCOPE_BY_PERMISSION,
} from '@rblocks/core/auth-actions'
import { afterEach, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { updateAuthSettings } from '#lib/auth-settings.js'
import { ensureNativeAppClient } from '#lib/oauth-clients/ensure-client.js'
import { setOauthClientDisabled } from '#lib/oauth-clients/set-disabled.js'
import { updateOauthClient } from '#lib/oauth-clients/update-client.js'
import { SERVICE_ROLE } from '#lib/permissions.js'
import { INVALID_BEARER_MESSAGE } from '#pg/access-token.js'
import { SECOND_FACTOR_REQUIRED_MESSAGE } from '#pg/bearer-identity.js'
import { bearerPgSettings } from '#pg/pg-settings.js'

import {
  authorizeWithPkce,
  bearerHeaders,
  createTestOAuthClient,
  fetchClientCredentialsToken,
  fetchDelegatedToken,
  nativeAppSignIn,
  OAUTH_REDIRECT_URI,
  registerAgentClient,
} from '../helpers/oauth.js'
import {
  createTestUser,
  getAuthPool,
  getTestApp,
  getTestAuth,
  loginTestUser,
  postGraphQL,
  revokeConsent,
  setup,
  setUserRole,
  uniqueId,
} from '../helpers/utils.js'

setup()

const MCP_RESOURCE = config.MCP_RESOURCES[0]!

const GRAPHQL_URL = 'http://localhost/api/graphql'

function bearer(token: string) {
  return new Request(GRAPHQL_URL, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
  })
}

function settingsFor(token: string) {
  return bearerPgSettings(bearer(token), getTestAuth(), getAuthPool())
}

async function delegatedToken(
  userId: string,
  scope: string,
  resource: string = config.AUTH_AUDIENCE,
) {
  const { headers } = await loginTestUser(userId)
  return await fetchDelegatedToken(getTestApp(), headers, {
    scope,
    resource,
    clientName: uniqueId('agent'),
    grantableScopes: ALL_OAUTH_SCOPES,
  })
}

interface ClientToken {
  clientId: string
  token: string
}

async function expectRefusedOnceClientsAreGone(
  disabled: ClientToken,
  deleted: ClientToken,
) {
  await setOauthClientDisabled(getAuthPool(), disabled.clientId, true)
  await getAuthPool().query(`delete from "oauthClient" where "clientId" = $1`, [
    deleted.clientId,
  ])
  for (const { token } of [disabled, deleted]) {
    await expect(settingsFor(token)).rejects.toThrow(INVALID_BEARER_MESSAGE)
  }
}

async function newUser(role?: string) {
  const user = await createTestUser(
    `${uniqueId('bearer')}@example.com`,
    'test-password-123',
  )
  if (role) await setUserRole(user.id, role)
  return user
}

describe('machine tokens', () => {
  test('are attributed to the client and pinned to the service role', async () => {
    const client = await createTestOAuthClient()
    const { access_token: token } = await fetchClientCredentialsToken(
      getTestApp(),
      client,
    )
    const settings = await settingsFor(token)

    expect(settings?.['jwt.claims.user_id']).toBe(client.clientId)
    expect(settings?.['jwt.claims.client_id']).toBe(client.clientId)
    expect(settings?.['jwt.claims.role']).toBe(SERVICE_ROLE)
  })

  test('carry what the client was granted, under its name', async () => {
    const client = await createTestOAuthClient({
      scopes: [...MACHINE_CLIENT_SCOPES],
    })
    await updateOauthClient(getAuthPool(), client.clientId, {
      name: 'Nightly importer',
    })
    const { access_token: token } = await fetchClientCredentialsToken(
      getTestApp(),
      client,
    )
    const settings = await settingsFor(token)

    expect(settings?.['jwt.claims.permissions']?.split(' ')).toEqual(
      expect.arrayContaining(['content_write', 'asset_write', 'audit_read']),
    )
    expect(settings?.['jwt.claims.permissions']).not.toContain('user_manage')
    expect(settings?.['jwt.claims.name']).toBe('Nightly importer')
    expect(settings?.['jwt.claims.grantable_scopes']?.split(' ')).toEqual(
      expect.arrayContaining([SCOPE_BY_PERMISSION.content_write, 'audit:read']),
    )
  })

  test('lose a permission as soon as the grant narrows, before the token expires', async () => {
    const client = await createTestOAuthClient({
      scopes: [
        SCOPE_BY_PERMISSION.content_read,
        SCOPE_BY_PERMISSION.content_write,
      ],
    })
    const { access_token: token } = await fetchClientCredentialsToken(
      getTestApp(),
      client,
    )
    await updateOauthClient(getAuthPool(), client.clientId, {
      scopes: [SCOPE_BY_PERMISSION.content_read],
    })

    expect((await settingsFor(token))?.['jwt.claims.permissions']).toBe(
      'content_read',
    )
  })

  test('are refused once the client is disabled or deleted', async () => {
    const machineToken = async () => {
      const client = await createTestOAuthClient()
      const { access_token: token } = await fetchClientCredentialsToken(
        getTestApp(),
        client,
      )
      return { clientId: client.clientId, token }
    }
    const [disabled, deleted] = await Promise.all([
      machineToken(),
      machineToken(),
    ])
    await expectRefusedOnceClientsAreGone(disabled, deleted)
  })

  test('keep their permissions while second factor enforcement is on', async () => {
    const client = await createTestOAuthClient()
    const { access_token: token } = await fetchClientCredentialsToken(
      getTestApp(),
      client,
    )
    await updateAuthSettings(getAuthPool(), { secondFactorRequired: true })
    try {
      const settings = await settingsFor(token)
      expect(settings?.['jwt.claims.permissions']).toContain(
        'content_read_published',
      )
    } finally {
      await updateAuthSettings(getAuthPool(), { secondFactorRequired: false })
    }
  })
})

describe('delegated tokens', () => {
  test('are attributed to the user, not the client', async () => {
    const user = await newUser()
    const { accessToken, clientId } = await delegatedToken(
      user.id,
      SCOPE_BY_PERMISSION.content_read,
    )
    const settings = await settingsFor(accessToken)

    expect(settings?.['jwt.claims.user_id']).toBe(user.id)
    expect(settings?.['jwt.claims.client_id']).toBe(clientId)
  })

  test('carry the user real role rather than `service`', async () => {
    const user = await newUser('publisher')
    const { accessToken } = await delegatedToken(
      user.id,
      SCOPE_BY_PERMISSION.content_read,
    )
    const settings = await settingsFor(accessToken)

    expect(settings?.['jwt.claims.role']).toBe('publisher')
  })

  test('tell the email address only with the `email` scope', async () => {
    const user = await newUser()
    const { headers } = await loginTestUser(user.id)
    const read = SCOPE_BY_PERMISSION.content_read
    const clientId = await registerAgentClient(getTestApp(), [read])
    await getAuthPool().query(
      `update app_auth."oauthClient" set scopes = $2::jsonb where "clientId" = $1`,
      [clientId, JSON.stringify(['openid', 'email', read])],
    )
    const emailFor = async (scope: string) => {
      const { access_token: token } = await authorizeWithPkce(
        getTestApp(),
        headers,
        { clientId, redirectUri: OAUTH_REDIRECT_URI, scope },
      )
      return (await settingsFor(token))?.['jwt.claims.email']
    }

    expect(await emailFor(read)).toBe('')
    expect(await emailFor(`openid email ${read}`)).toBe(user.email)
  })

  test('tell the native editor the email address', async () => {
    const user = await newUser()
    const { headers } = await loginTestUser(user.id)
    await ensureNativeAppClient(getAuthPool())
    const tokens = await nativeAppSignIn(getTestApp(), headers)

    expect(await settingsFor(tokens.access_token)).toMatchObject({
      'jwt.claims.email': user.email,
    })
  })

  test('are limited to the scopes that were granted', async () => {
    const user = await newUser('publisher')
    const { accessToken } = await delegatedToken(
      user.id,
      SCOPE_BY_PERMISSION.content_read,
    )
    const settings = await settingsFor(accessToken)

    expect(settings?.['jwt.claims.permissions']).toBe('content_read')
  })

  test('name what the user could hold through the client, beyond the granted scope', async () => {
    const user = await newUser('admin')
    const { accessToken, clientId } = await delegatedToken(
      user.id,
      SCOPE_BY_PERMISSION.content_read,
    )
    await getAuthPool().query(
      `update app_auth."oauthClient" set scopes = $2::jsonb where "clientId" = $1`,
      [
        clientId,
        JSON.stringify([
          SCOPE_BY_PERMISSION.content_read,
          SCOPE_BY_PERMISSION.content_write,
        ]),
      ],
    )
    const settings = await settingsFor(accessToken)

    expect(settings?.['jwt.claims.permissions']).toBe('content_read')
    expect(
      settings?.['jwt.claims.grantable_scopes']?.split(' ').toSorted(),
    ).toEqual(
      [
        SCOPE_BY_PERMISSION.content_read,
        SCOPE_BY_PERMISSION.content_write,
      ].toSorted(),
    )
  })

  test('cannot exceed the permissions the role carries', async () => {
    const user = await newUser('user')
    const { accessToken } = await delegatedToken(
      user.id,
      `${SCOPE_BY_PERMISSION.content_read} document:publish`,
    )
    const settings = await settingsFor(accessToken)

    // `user` has no document_publish, so the granted scope is dropped.
    expect(settings?.['jwt.claims.permissions']).toBe('content_read')
  })

  test('lose authority as soon as the role is downgraded', async () => {
    const user = await newUser('publisher')
    const { accessToken } = await delegatedToken(
      user.id,
      `${SCOPE_BY_PERMISSION.content_read} document:publish`,
    )
    expect((await settingsFor(accessToken))?.['jwt.claims.permissions']).toBe(
      'content_read document_publish',
    )

    await setUserRole(user.id, 'user')

    expect((await settingsFor(accessToken))?.['jwt.claims.permissions']).toBe(
      'content_read',
    )
  })

  test('delegate user management only from an admin', async () => {
    const admin = await newUser('admin')
    const member = await newUser('user')
    const scope = `${SCOPE_BY_PERMISSION.content_read} ${SCOPE_BY_PERMISSION.user_manage}`

    const adminToken = await delegatedToken(admin.id, scope)
    expect(
      (await settingsFor(adminToken.accessToken))?.['jwt.claims.permissions'],
    ).toBe('content_read user_manage')

    const memberToken = await delegatedToken(member.id, scope)
    expect(
      (await settingsFor(memberToken.accessToken))?.['jwt.claims.permissions'],
    ).toBe('content_read')
  })

  test('are rejected once the user is banned', async () => {
    const user = await newUser()
    const { accessToken } = await delegatedToken(
      user.id,
      SCOPE_BY_PERMISSION.content_read,
    )
    await getAuthPool().query(`update "user" set banned = true where id = $1`, [
      user.id,
    ])

    await expect(settingsFor(accessToken)).rejects.toThrow(
      'Invalid or expired access token',
    )
  })

  test('are rejected once the client is disabled or deleted', async () => {
    const user = await newUser()
    const userToken = async () => {
      const { clientId, accessToken } = await delegatedToken(
        user.id,
        SCOPE_BY_PERMISSION.content_read,
      )
      return { clientId, token: accessToken }
    }
    await expectRefusedOnceClientsAreGone(await userToken(), await userToken())
  })

  test('are accepted again once a temporary ban has expired', async () => {
    const user = await newUser()
    const { accessToken } = await delegatedToken(
      user.id,
      SCOPE_BY_PERMISSION.content_read,
    )
    await getAuthPool().query(
      `update "user" set banned = true, "banExpires" = now() - interval '1 hour'
        where id = $1`,
      [user.id],
    )

    await expect(settingsFor(accessToken)).resolves.toMatchObject({
      'jwt.claims.user_id': user.id,
    })
  })
})

describe('revoked access', () => {
  test('refuses a token once the user revokes its app, and keeps their other apps working', async () => {
    const user = await newUser()
    const revoked = await delegatedToken(
      user.id,
      SCOPE_BY_PERMISSION.content_read,
    )
    const kept = await delegatedToken(user.id, SCOPE_BY_PERMISSION.content_read)

    await revokeConsent(user.id, revoked.clientId)

    await expect(settingsFor(revoked.accessToken)).rejects.toThrow(
      INVALID_BEARER_MESSAGE,
    )
    await expect(settingsFor(kept.accessToken)).resolves.toMatchObject({
      'jwt.claims.user_id': user.id,
    })
  })

  test('accepts a token issued after the revocation', async () => {
    const user = await newUser()
    const { clientId, accessToken } = await delegatedToken(
      user.id,
      SCOPE_BY_PERMISSION.content_read,
    )
    await revokeConsent(user.id, clientId)
    await getDbPool().query(
      `update app_private.oauth_grant_revocation
          set revoked_at = revoked_at - interval '2 seconds'
        where user_id = $1`,
      [user.id],
    )

    await expect(settingsFor(accessToken)).resolves.toMatchObject({
      'jwt.claims.user_id': user.id,
    })
  })

  test("refuses tokens issued before an admin ended the user's sessions", async () => {
    const user = await newUser()
    const { accessToken } = await delegatedToken(
      user.id,
      SCOPE_BY_PERMISSION.content_read,
    )

    await getDbPool().query('select app_private.revoke_user_access($1)', [
      user.id,
    ])

    await expect(settingsFor(accessToken)).rejects.toThrow(
      INVALID_BEARER_MESSAGE,
    )
  })
})

describe('second factor enforcement', () => {
  afterEach(async () => {
    await updateAuthSettings(getAuthPool(), { secondFactorRequired: false })
  })

  test('are rejected with the reason until the user enrols', async () => {
    const user = await newUser()
    const { accessToken } = await delegatedToken(
      user.id,
      SCOPE_BY_PERMISSION.content_read,
    )
    await updateAuthSettings(getAuthPool(), { secondFactorRequired: true })

    await expect(settingsFor(accessToken)).rejects.toThrow(
      SECOND_FACTOR_REQUIRED_MESSAGE,
    )
    const refused = await postGraphQL({
      query: '{ isAuthenticated }',
      headers: bearerHeaders(accessToken),
    })
    expect(refused.status).toBe(401)
    expect(refused.headers.get('www-authenticate')).toContain(
      'Bearer error="insufficient_user_authentication"',
    )

    await getAuthPool().query(
      `update "user" set "twoFactorEnabled" = true where id = $1`,
      [user.id],
    )
    await expect(settingsFor(accessToken)).resolves.toMatchObject({
      'jwt.claims.permissions': 'content_read',
    })
  })
})

describe('audience', () => {
  test('a token minted for an MCP endpoint is refused; the MCP server exchanges it first', async () => {
    const user = await newUser('publisher')
    const { accessToken } = await delegatedToken(
      user.id,
      SCOPE_BY_PERMISSION.content_read,
      MCP_RESOURCE,
    )
    await expect(settingsFor(accessToken)).rejects.toThrow(
      'Invalid or expired access token',
    )
  })
})

describe('invalid bearers', () => {
  test('fail closed rather than falling through to anon', async () => {
    await expect(settingsFor('not-a-token')).rejects.toThrow(
      'Invalid or expired access token',
    )
  })

  test('refuse a session JWT, which serves app routes and names no client', async () => {
    const user = await newUser()
    const { headers } = await loginTestUser(user.id)
    const response = await getTestApp().request('/api/auth/token', { headers })
    const { token } = (await response.json()) as { token: string }

    await expect(settingsFor(token)).rejects.toThrow(INVALID_BEARER_MESSAGE)
  })

  test('are ignored when no Authorization header is present', async () => {
    await expect(
      bearerPgSettings(
        new Request(GRAPHQL_URL, { method: 'POST' }),
        getTestAuth(),
        getAuthPool(),
      ),
    ).resolves.toBeNull()
  })
})
