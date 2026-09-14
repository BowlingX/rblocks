import { afterEach, describe, expect, test } from 'vitest'

import { updateAuthSettings } from '#lib/auth-settings.js'

import {
  createTestUser,
  getAuthPool,
  getTestAuth,
  loginTestUser,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

async function enableTotp(userId: string) {
  await getAuthPool().query(
    `update "user" set "twoFactorEnabled" = true where id = $1`,
    [userId],
  )
}

async function sessionFor(userId: string) {
  const { headers } = await loginTestUser(userId)
  const session = await getTestAuth().api.getSession({ headers })
  return session as (typeof session & { secondFactorRequired?: boolean }) | null
}

describe('second factor gate on the session', () => {
  afterEach(async () => {
    await updateAuthSettings(getAuthPool(), { secondFactorRequired: false })
  })

  test('strips permissions from password accounts until they enrol', async () => {
    const user = await createTestUser(`${uniqueId('gated')}@example.com`)
    await updateAuthSettings(getAuthPool(), { secondFactorRequired: true })

    const gated = await sessionFor(user.id)
    expect(gated?.secondFactorRequired).toBe(true)
    expect(gated?.permissions).toEqual([])

    await enableTotp(user.id)
    const enrolled = await sessionFor(user.id)
    expect(enrolled?.secondFactorRequired).toBe(false)
    expect(enrolled?.permissions).toContain('content_read')
  })

  test('leaves provider-only accounts alone', async () => {
    const user = await createTestUser(`${uniqueId('sso-only')}@example.com`)
    await getAuthPool().query(
      `delete from "account" where "userId" = $1 and "providerId" = 'credential'`,
      [user.id],
    )
    await updateAuthSettings(getAuthPool(), { secondFactorRequired: true })

    const session = await sessionFor(user.id)
    expect(session?.secondFactorRequired).toBe(false)
    expect(session?.permissions).toContain('content_read')
  })
})
