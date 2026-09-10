import { describe, expect, it } from 'vitest'

import { getAuthPool, getTestApp, setup } from '../helpers/utils.js'

setup()

describe('email sign-up', () => {
  it('rejects self-registration and creates no user', async () => {
    const email = 'self-registered@example.com'
    const response = await getTestApp().request('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'test-password-123', name: 'X' }),
    })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'EMAIL_PASSWORD_SIGN_UP_DISABLED',
    })
    const { rows } = await getAuthPool().query(
      'select id from "user" where email = $1',
      [email],
    )
    expect(rows).toHaveLength(0)
  })
})
