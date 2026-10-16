import { afterEach, describe, expect, test } from 'vitest'

import { updateAuthSettings } from '#lib/auth-settings.js'

import { seedPasskey } from '../helpers/admin.js'
import { openOwnerClient } from '../helpers/pg-session.js'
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
  async function removeOnlyPasskey(keepPassword: boolean) {
    const { userId, headers } = await signedInUser('passkey-only')
    await using owner = await openOwnerClient()
    if (!keepPassword) {
      await owner.client.query(
        `delete from app_auth."account" where "userId" = $1`,
        [userId],
      )
    }
    await seedPasskey(owner.client, userId)
    return authedPost(headers, '/api/auth/passkey/delete-passkey', {
      id: `${userId}-passkey`,
    })
  }

  test('refuses the last way to sign in', async () => {
    const response = await removeOnlyPasskey(false)
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'LAST_SIGN_IN_METHOD',
    })
  })

  test('removes one while a password still signs in', async () => {
    const response = await removeOnlyPasskey(true)
    expect(response.status).toBe(200)
  })
})
