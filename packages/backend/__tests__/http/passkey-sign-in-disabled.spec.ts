import { afterEach, describe, expect, test } from 'vitest'

import { updateAuthSettings } from '#lib/auth-settings.js'

import {
  authedPost,
  getAuthPool,
  getTestApp,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

function generateOptions() {
  return getTestApp().request(
    '/api/auth/passkey/generate-authenticate-options',
    {
      method: 'GET',
    },
  )
}

describe('passkey sign-in switched off', () => {
  afterEach(async () => {
    await updateAuthSettings(getAuthPool(), { passkeySignInEnabled: true })
  })

  test('refuses passkey authentication and registration', async () => {
    await updateAuthSettings(getAuthPool(), { passkeySignInEnabled: false })

    const authenticate = await generateOptions()
    expect(authenticate.status).toBe(403)
    expect(await authenticate.json()).toMatchObject({
      code: 'PASSKEY_SIGN_IN_DISABLED',
    })

    const register = await getTestApp().request(
      '/api/auth/passkey/generate-register-options',
      { method: 'GET' },
    )
    expect(register.status).toBe(403)
  })

  test('answers again once switched on', async () => {
    await updateAuthSettings(getAuthPool(), { passkeySignInEnabled: false })
    await updateAuthSettings(getAuthPool(), { passkeySignInEnabled: true })
    expect((await generateOptions()).status).not.toBe(403)
  })
})

describe('removing a passkey', () => {
  async function passkeyUser(keepPassword: boolean) {
    const { userId, headers } = await signedInUser('passkey-only')
    if (!keepPassword) {
      await getAuthPool().query(`delete from "account" where "userId" = $1`, [
        userId,
      ])
    }
    await getAuthPool().query(
      `insert into "passkey" (id, "publicKey", "userId", "credentialID", counter, "deviceType", "backedUp", "createdAt")
       values ($1 || '-passkey', 'pk', $1, $1 || '-cred', 0, 'singleDevice', false, now())`,
      [userId],
    )
    return () =>
      authedPost(headers, '/api/auth/passkey/delete-passkey', {
        id: `${userId}-passkey`,
      })
  }

  test('refuses the last way to sign in', async () => {
    const response = await (await passkeyUser(false))()
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'LAST_SIGN_IN_METHOD',
    })
  })

  test('removes one while a password still signs in', async () => {
    const response = await (await passkeyUser(true))()
    expect(response.status).toBe(200)
  })
})
