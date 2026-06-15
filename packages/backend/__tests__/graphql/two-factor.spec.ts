import { base32 } from '@better-auth/utils/base32'
import { createOTP } from '@better-auth/utils/otp'
import { describe, expect, it } from 'vitest'

import {
  authedPost,
  createTestUser,
  loginTestUser,
  setup,
} from '../helpers/utils.js'

setup()

const PASSWORD = 'test-password-123'

describe('two-factor enable flow', () => {
  it('enables TOTP, verifies a code and marks the factor verified', async () => {
    const user = await createTestUser('two-factor@example.com', PASSWORD)
    const { headers } = await loginTestUser(user.id)

    const enableRes = await authedPost(headers, '/api/auth/two-factor/enable', {
      password: PASSWORD,
    })
    expect(enableRes.status).toBe(200)
    const { totpURI, backupCodes } = (await enableRes.json()) as {
      totpURI: string
      backupCodes: string[]
    }
    expect(backupCodes.length).toBeGreaterThan(0)

    const secretParam = new URL(totpURI).searchParams.get('secret')
    expect(secretParam).toBeTruthy()
    const secret = new TextDecoder().decode(base32.decode(secretParam!))
    const code = await createOTP(secret, { digits: 6 }).totp()

    const verifyRes = await authedPost(
      headers,
      '/api/auth/two-factor/verify-totp',
      { code },
    )
    expect(verifyRes.status).toBe(200)

    const { rows } = await getDbPool().query<{
      verified: boolean
      twoFactorEnabled: boolean
    }>(
      `select tf."verified", u."twoFactorEnabled"
       from app_auth."twoFactor" tf
       join app_auth."user" u on u.id = tf."userId"
       where tf."userId" = $1`,
      [user.id],
    )
    expect(rows[0]?.verified).toBe(true)
    expect(rows[0]?.twoFactorEnabled).toBe(true)
  })
})
