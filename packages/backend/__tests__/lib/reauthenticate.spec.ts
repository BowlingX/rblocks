import { describe, expect, test } from 'vitest'

import { SESSION_TOKEN_COOKIE } from '#lib/auth.js'

import {
  authedPost,
  createTestUser,
  getAuthPool,
  getTestApp,
  loginTestUser,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

const PASSWORD = 'reauth-password-123'
const REGISTER_OPTIONS_PATH = '/api/auth/passkey/generate-register-options'

async function staleSession() {
  const user = await createTestUser(
    `${uniqueId('reauth')}@example.com`,
    PASSWORD,
  )
  const { headers, token } = await loginTestUser(user.id)
  await getAuthPool().query(
    `update "session" set "createdAt" = now() - interval '2 days' where token = $1`,
    [token],
  )
  return { user, headers, token }
}

async function sessionTokens(userId: string) {
  const { rows } = await getAuthPool().query<{ token: string }>(
    `select token from "session" where "userId" = $1`,
    [userId],
  )
  return rows.map((row) => row.token)
}

function sessionCookie(response: Response) {
  const cookie = response.headers
    .getSetCookie()
    .find((entry) => entry.startsWith(`${SESSION_TOKEN_COOKIE}=`))
  return cookie?.split(';')[0]
}

function requestRegisterOptions(cookie: string) {
  return getTestApp().request(REGISTER_OPTIONS_PATH, { headers: { cookie } })
}

describe('reauthenticate', () => {
  test('rejects a wrong password and keeps the session untouched', async () => {
    const { headers, token } = await staleSession()

    const response = await authedPost(headers, '/api/auth/reauthenticate', {
      password: 'not-the-password',
    })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code: 'INVALID_PASSWORD' })

    const { rows } = await getAuthPool().query(
      `select token from "session" where token = $1`,
      [token],
    )
    expect(rows).toHaveLength(1)
  })

  test('replaces a stale session with a fresh one', async () => {
    const { user, headers, token } = await staleSession()

    const stale = await requestRegisterOptions(headers.get('cookie') ?? '')
    expect(stale.status).toBe(403)
    expect(await stale.json()).toMatchObject({ code: 'SESSION_NOT_FRESH' })

    const before = await sessionTokens(user.id)

    const response = await authedPost(headers, '/api/auth/reauthenticate', {
      password: PASSWORD,
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: true })

    const after = await sessionTokens(user.id)
    expect(after).not.toContain(token)
    expect(after.filter((entry) => !before.includes(entry))).toHaveLength(1)

    const cookie = sessionCookie(response)
    expect(cookie).toBeDefined()

    const retried = await requestRegisterOptions(cookie!)
    expect(retried.status).toBe(200)
  })

  test('requires a session', async () => {
    const response = await getTestApp().request('/api/auth/reauthenticate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: PASSWORD }),
    })

    expect(response.status).toBe(401)
  })
})
