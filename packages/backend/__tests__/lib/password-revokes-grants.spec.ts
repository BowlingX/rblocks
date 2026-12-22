import { SCOPE_BY_PERMISSION } from '@rblocks/core/auth-actions'
import { expect, test } from 'vitest'

import {
  authorizeWithPkce,
  bearerHeaders,
  OAUTH_REDIRECT_URI,
  refreshTokens,
  registerAgentClient,
} from '../helpers/oauth.js'
import {
  authedPost,
  createInviteToken,
  createTestUser,
  getTestApp,
  loginTestUser,
  postGraphQL,
  resetPasswordWithToken,
  sessionTokens,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

const PASSWORD = 'test-password-123'
const SCOPES = [SCOPE_BY_PERMISSION.content_read, 'offline_access']

const allowWithoutConsent = (clientId: string) =>
  getDbPool().query(
    `update app_auth."oauthClient" set "skipConsent" = true where "clientId" = $1`,
    [clientId],
  )

const makeSessionsDueForRefresh = (userId: string) =>
  getDbPool().query(
    `update app_auth."session" set "expiresAt" = "expiresAt" - interval '2 hours' where "userId" = $1`,
    [userId],
  )

async function userWithConnectedApp() {
  const user = await createTestUser(
    `${uniqueId('connected')}@example.com`,
    PASSWORD,
  )
  const { headers } = await loginTestUser(user.id)
  const clientId = await registerAgentClient(getTestApp(), SCOPES)
  const tokens = await authorizeWithPkce(getTestApp(), headers, {
    clientId,
    redirectUri: OAUTH_REDIRECT_URI,
    scope: SCOPES.join(' '),
  })
  const appAccess = async () => {
    const [read, refresh] = [
      await postGraphQL({
        query: '{ __typename }',
        headers: bearerHeaders(tokens.access_token),
      }),
      await refreshTokens(getTestApp(), clientId, tokens.refresh_token!),
    ]
    return { read: read.status, refresh: refresh.status }
  }
  return { user, headers, appAccess }
}

const changePassword = (
  headers: Headers,
  revokeOtherSessions: boolean,
  currentPassword = PASSWORD,
) =>
  authedPost(headers, '/api/auth/change-password', {
    currentPassword,
    newPassword: 'another-password-123',
    revokeOtherSessions,
  })

test('a password reset ends every session and connected app', async () => {
  const { user, appAccess } = await userWithConnectedApp()

  const reset = await resetPasswordWithToken(await createInviteToken(user.id))

  expect(reset.status).toBe(200)
  expect(await sessionTokens(user.id)).toEqual([])
  expect(await appAccess()).toEqual({ read: 401, refresh: 400 })
})

test('a password change that signs out everywhere else ends connected apps too', async () => {
  const { user, headers, appAccess } = await userWithConnectedApp()

  expect((await changePassword(headers, true)).status).toBe(200)

  expect(await sessionTokens(user.id)).toHaveLength(1)
  expect(await appAccess()).toEqual({ read: 401, refresh: 400 })
})

test('a plain password change keeps connected apps', async () => {
  const { headers, appAccess } = await userWithConnectedApp()

  expect((await changePassword(headers, false)).status).toBe(200)

  expect(await appAccess()).toEqual({ read: 200, refresh: 200 })
})

test('a session that is due for a refresh does not turn a password change into a sign-out', async () => {
  const { user, headers, appAccess } = await userWithConnectedApp()

  await makeSessionsDueForRefresh(user.id)
  expect((await changePassword(headers, true, 'wrong-password')).status).toBe(
    400,
  )
  await makeSessionsDueForRefresh(user.id)
  expect((await changePassword(headers, false)).status).toBe(200)

  expect(await appAccess()).toEqual({ read: 200, refresh: 200 })
})

test('signing out everywhere else reaches an app that never asks for consent', async () => {
  const user = await createTestUser(
    `${uniqueId('trusted')}@example.com`,
    PASSWORD,
  )
  const { headers } = await loginTestUser(user.id)
  const scopes = [SCOPE_BY_PERMISSION.content_read]
  const clientId = await registerAgentClient(getTestApp(), scopes)
  await allowWithoutConsent(clientId)
  const { access_token: token } = await authorizeWithPkce(
    getTestApp(),
    headers,
    { clientId, redirectUri: OAUTH_REDIRECT_URI, scope: scopes.join(' ') },
  )
  const read = async () => {
    const response = await postGraphQL({
      query: '{ __typename }',
      headers: bearerHeaders(token),
    })
    return response.status
  }
  expect(await read()).toBe(200)

  expect((await changePassword(headers, true)).status).toBe(200)

  expect(await read()).toBe(401)
})
