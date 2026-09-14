import { afterEach, describe, expect, test } from 'vitest'

import { updateAuthSettings } from '#lib/auth-settings.js'

import { getAuthPool, getTestApp, setup } from '../helpers/utils.js'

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
