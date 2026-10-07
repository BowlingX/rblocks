import { describe, expect, test } from 'vitest'

import {
  authedPost,
  createTestUser,
  loginTestUser,
  sessionTokens,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

const PASSWORD = 'replaced-session-123'
const SIGN_IN_PATH = '/api/auth/sign-in/email'

async function signedInUser() {
  const email = `${uniqueId('replaced')}@example.com`
  const user = await createTestUser(email, PASSWORD)
  const { headers, token } = await loginTestUser(user.id)
  return { userId: user.id, email, headers, token }
}

describe('a sign-in replacing the browser session', () => {
  test('ends the session it replaces', async () => {
    const { userId, email, headers, token } = await signedInUser()
    const res = await authedPost(headers, SIGN_IN_PATH, {
      email,
      password: PASSWORD,
    })
    expect(res.status).toBe(200)
    const tokens = await sessionTokens(userId)
    expect(tokens).toHaveLength(1)
    expect(tokens).not.toContain(token)
  })

  test("keeps another account's session", async () => {
    const owner = await signedInUser()
    const other = await signedInUser()
    const res = await authedPost(owner.headers, SIGN_IN_PATH, {
      email: other.email,
      password: PASSWORD,
    })
    expect(res.status).toBe(200)
    expect(await sessionTokens(owner.userId)).toEqual([owner.token])
  })
})
