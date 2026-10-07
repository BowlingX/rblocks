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

const PATH = '/api/auth/update-user'

async function signedInUser() {
  const user = await createTestUser(`${uniqueId('appearance')}@example.com`)
  const { headers } = await loginTestUser(user.id)
  return { userId: user.id, headers }
}

async function storedAppearance(userId: string) {
  const { rows } = await getAuthPool().query(
    `select "theme", "colorScheme" from "user" where id = $1`,
    [userId],
  )
  return rows[0]
}

describe('update-user appearance', () => {
  test('persists the theme and color scheme', async () => {
    const { userId, headers } = await signedInUser()
    const res = await authedPost(headers, PATH, {
      theme: 'dark',
      colorScheme: 'ember',
    })
    expect(res.status).toBe(200)
    expect(await storedAppearance(userId)).toEqual({
      theme: 'dark',
      colorScheme: 'ember',
    })
  })

  test('rejects values outside the presets', async () => {
    const { userId, headers } = await signedInUser()
    const res = await authedPost(headers, PATH, {
      theme: 'system',
      colorScheme: 'neon',
    })
    expect(res.status).toBe(400)
    expect(await storedAppearance(userId)).toEqual({
      theme: null,
      colorScheme: null,
    })
  })
})
