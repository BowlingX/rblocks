import { describe, expect, test } from 'vitest'

import { updateAuthSettings } from '#lib/auth-settings.js'

import {
  authedPost,
  createTestUser,
  getAuthPool,
  loginTestUser,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

const PATH = '/api/auth/set-password'
const NEW_PASSWORD = 'a-brand-new-password-1'

async function providerOnlyUser(prefix: string) {
  const user = await createTestUser(`${uniqueId(prefix)}@example.com`)
  await getAuthPool().query(
    `delete from "account" where "userId" = $1 and "providerId" = 'credential'`,
    [user.id],
  )
  const { headers, token } = await loginTestUser(user.id)
  return { user, headers, token }
}

async function ageSession(token: string) {
  await getAuthPool().query(
    `update "session" set "createdAt" = now() - interval '2 days' where token = $1`,
    [token],
  )
}

/** The lockout guard refuses switching password sign-in off until an admin can use a provider. */
async function allowPasswordSignInOff(providerId: string) {
  const pool = getAuthPool()
  await pool.query(
    `insert into app_auth."ssoProvider" (id, issuer, "oidcConfig", "providerId", domain, "displayName", enabled)
     values ($1, $2, $3, $1, 'idp.example.com', $1, true)`,
    [
      providerId,
      `https://${providerId}.example.com`,
      JSON.stringify({
        issuer: `https://${providerId}.example.com`,
        clientId: `${providerId}-client`,
        clientSecret: 'top-secret',
        pkce: true,
      }),
    ],
  )
  const admin = await createTestUser(`${uniqueId('sso-admin')}@example.com`)
  await pool.query(`update "user" set role = 'admin' where id = $1`, [admin.id])
  await pool.query(
    `insert into "account" (id, "userId", "providerId", "accountId", "createdAt", "updatedAt")
     values ($1, $2, $3, $1, now(), now())`,
    [uniqueId('acc'), admin.id, providerId],
  )
  return async () => {
    await updateAuthSettings(pool, { passwordSignInEnabled: true })
    await pool.query(`delete from app_auth."ssoProvider" where id = $1`, [
      providerId,
    ])
  }
}

function credentialAccounts(userId: string) {
  return getAuthPool().query(
    `select password from "account" where "userId" = $1 and "providerId" = 'credential'`,
    [userId],
  )
}

describe('set-password', () => {
  test('adds a credential account on a fresh session', async () => {
    const { user, headers } = await providerOnlyUser('setpw-fresh')

    const response = await authedPost(headers, PATH, {
      newPassword: NEW_PASSWORD,
    })

    expect(response.status).toBe(200)
    const { rows } = await credentialAccounts(user.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.password).toBeTruthy()
  })

  test('refuses a stale session', async () => {
    const { user, headers, token } = await providerOnlyUser('setpw-stale')
    await ageSession(token)

    const response = await authedPost(headers, PATH, {
      newPassword: NEW_PASSWORD,
    })

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ code: 'SESSION_NOT_FRESH' })
    const { rows } = await credentialAccounts(user.id)
    expect(rows).toHaveLength(0)
  })

  test('refuses a password that is too short', async () => {
    const { headers } = await providerOnlyUser('setpw-short')

    const response = await authedPost(headers, PATH, { newPassword: 'short' })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code: 'PASSWORD_TOO_SHORT' })
  })

  test('refuses an account that already has a password', async () => {
    const user = await createTestUser(`${uniqueId('setpw-has')}@example.com`)
    const { headers } = await loginTestUser(user.id)

    const response = await authedPost(headers, PATH, {
      newPassword: NEW_PASSWORD,
    })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'PASSWORD_ALREADY_SET',
    })
  })

  test('refuses while password sign-in is switched off', async () => {
    const { user, headers } = await providerOnlyUser('setpw-off')
    const restore = await allowPasswordSignInOff(uniqueId('okta'))
    await updateAuthSettings(getAuthPool(), { passwordSignInEnabled: false })
    try {
      const response = await authedPost(headers, PATH, {
        newPassword: NEW_PASSWORD,
      })

      expect(response.status).toBe(403)
      expect(await response.json()).toMatchObject({
        code: 'PASSWORD_SIGN_IN_DISABLED',
      })
      const { rows } = await credentialAccounts(user.id)
      expect(rows).toHaveLength(0)
    } finally {
      await restore()
    }
  })
})
