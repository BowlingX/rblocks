import { describe, expect, test } from 'vitest'

import {
  authedPost,
  createTestUser,
  getAuthPool,
  loginTestUser,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

const PASSWORD = 'two-factor-password-123'
const ENABLE_PATH = '/api/auth/two-factor/enable'
const DISABLE_PATH = '/api/auth/two-factor/disable'
const TOTP_URI_PATH = '/api/auth/two-factor/get-totp-uri'

async function dropCredentialAccount(userId: string) {
  await getAuthPool().query(
    `delete from "account" where "userId" = $1 and "providerId" = 'credential'`,
    [userId],
  )
}

async function ageSession(token: string) {
  await getAuthPool().query(
    `update "session" set "createdAt" = now() - interval '2 days' where token = $1`,
    [token],
  )
}

async function signedInUser(prefix: string) {
  const user = await createTestUser(`${uniqueId(prefix)}@example.com`, PASSWORD)
  const { headers, token } = await loginTestUser(user.id)
  return { user, headers, token }
}

async function passwordlessUser(prefix: string) {
  const session = await signedInUser(prefix)
  await dropCredentialAccount(session.user.id)
  return session
}

describe('two-factor freshness for accounts without a password', () => {
  test('refuses enabling on a stale session', async () => {
    const { headers, token } = await passwordlessUser('2fa-stale')
    await ageSession(token)

    const response = await authedPost(headers, ENABLE_PATH, { method: 'totp' })

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ code: 'SESSION_NOT_FRESH' })
  })

  test('a supplied password does not buy past the freshness check', async () => {
    const { headers, token } = await passwordlessUser('2fa-bypass')
    await ageSession(token)

    const response = await authedPost(headers, ENABLE_PATH, {
      method: 'totp',
      password: PASSWORD,
    })

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ code: 'SESSION_NOT_FRESH' })
  })

  test('enables without a password on a fresh session', async () => {
    const { headers } = await passwordlessUser('2fa-fresh')

    const response = await authedPost(headers, ENABLE_PATH, { method: 'totp' })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      totpURI: expect.stringContaining('otpauth://'),
      backupCodes: expect.any(Array),
    })
  })

  test('guards disabling and the totp secret alike', async () => {
    const { headers, token } = await passwordlessUser('2fa-routes')
    await ageSession(token)

    const disable = await authedPost(headers, DISABLE_PATH, {})
    expect(disable.status).toBe(403)
    expect(await disable.json()).toMatchObject({ code: 'SESSION_NOT_FRESH' })

    const totpUri = await authedPost(headers, TOTP_URI_PATH, {})
    expect(totpUri.status).toBe(403)
    expect(await totpUri.json()).toMatchObject({ code: 'SESSION_NOT_FRESH' })
  })
})

describe('two-factor for accounts with a password', () => {
  test('accepts the password on a stale session', async () => {
    const { headers, token } = await signedInUser('2fa-pw-stale')
    await ageSession(token)

    const response = await authedPost(headers, ENABLE_PATH, {
      method: 'totp',
      password: PASSWORD,
    })

    expect(response.status).toBe(200)
  })

  test('still demands the password on a fresh session', async () => {
    const { headers } = await signedInUser('2fa-pw-fresh')

    const response = await authedPost(headers, ENABLE_PATH, { method: 'totp' })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code: 'INVALID_PASSWORD' })
  })
})
