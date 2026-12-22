import { afterEach, expect, test } from 'vitest'

import { updateAuthSettings } from '#lib/auth-settings.js'

import {
  authedPost,
  createTestUser,
  getAuthPool,
  sessionTokens,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

const PASSWORD = 'test-password-123'

afterEach(async () => {
  await updateAuthSettings(getAuthPool(), { secondFactorRequired: false })
})

async function passkeyUser() {
  const user = await createTestUser(
    `${uniqueId('passkey-only')}@example.com`,
    PASSWORD,
  )
  await getAuthPool().query(
    `insert into "passkey" (id, "publicKey", "userId", "credentialID", counter, "deviceType", "backedUp", "createdAt")
     values ($1, 'pk', $2, $1, 0, 'singleDevice', false, now())`,
    [uniqueId('passkey'), user.id],
  )
  return user
}

const signIn = (email: string, password = PASSWORD) =>
  authedPost(new Headers(), '/api/auth/sign-in/email', { email, password })

test('asks for the passkey once a second factor is enforced and it is the only one', async () => {
  const user = await passkeyUser()
  await updateAuthSettings(getAuthPool(), { secondFactorRequired: true })

  const refused = await signIn(user.email)
  expect(refused.status).toBe(403)
  expect(await refused.json()).toMatchObject({ code: 'PASSKEY_REQUIRED' })
  expect(refused.headers.get('set-cookie') ?? '').not.toContain('session_token')
  expect(await sessionTokens(user.id)).toEqual([])

  const wrong = await signIn(user.email, 'wrong-password')
  expect(wrong.status).toBe(401)
})

test('takes the password alone while no second factor is enforced', async () => {
  const user = await passkeyUser()
  expect((await signIn(user.email)).status).toBe(200)
})

test('lets someone without any second factor in to enrol one', async () => {
  const user = await createTestUser(
    `${uniqueId('no-factor')}@example.com`,
    PASSWORD,
  )
  await updateAuthSettings(getAuthPool(), { secondFactorRequired: true })
  expect((await signIn(user.email)).status).toBe(200)
})
