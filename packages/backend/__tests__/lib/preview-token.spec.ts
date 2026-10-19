import { decodeJwt } from 'jose'
import { afterEach, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { updateAuthSettings } from '#lib/auth-settings.js'
import { SERVICE_ROLE } from '#lib/permissions.js'

import {
  authedPost,
  errorCode,
  getAuthPool,
  getTestApp,
  revokeUserSessions,
  runGraphQLQuery,
  setUserRole,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

const MINT_PATH = '/api/auth/preview-token'
const site = 'http://localhost:3000'

function mint(headers: Headers, siteUrl = site, path = MINT_PATH) {
  return authedPost(headers, path, { site: siteUrl })
}

describe('editor preview tokens', () => {
  afterEach(async () => {
    await updateAuthSettings(getAuthPool(), { secondFactorRequired: false })
  })

  test('requires an editor session and an explicitly allowed site', async () => {
    const response = await getTestApp().request(MINT_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ site }),
    })
    expect(response.status).toBe(401)
    const { headers } = await signedInUser('preview-origin')
    expect((await mint(headers, 'https://untrusted.test')).status).toBe(403)
  })

  test.each([
    {
      editor: 'without draft access',
      revoke: (userId: string) => setUserRole(userId, SERVICE_ROLE),
      status: 403,
    },
    {
      editor: 'who is banned',
      revoke: (userId: string) =>
        getAuthPool().query(
          'update app_auth."user" set banned = true where id = $1',
          [userId],
        ),
      status: 403,
    },
    {
      editor: 'who still has to enrol a second factor',
      revoke: () =>
        updateAuthSettings(getAuthPool(), { secondFactorRequired: true }),
      status: 403,
    },
    { editor: 'who signed out', revoke: revokeUserSessions, status: 401 },
  ])('refuses an editor $editor', async ({ revoke, status }) => {
    const { headers, userId } = await signedInUser('preview-refused')
    await revoke(userId)
    expect((await mint(headers)).status).toBe(status)
  })

  test('caps the token lifetime at the session expiry', async () => {
    const { headers, userId } = await signedInUser('preview-expiry')
    await getAuthPool().query(
      'update app_auth."session" set "expiresAt" = now() + interval \'2 minutes\' where "userId" = $1',
      [userId],
    )
    const response = await mint(
      headers,
      site,
      `${MINT_PATH}?disableRefresh=true`,
    )
    expect(response.status).toBe(200)
    const { expiresAt } = (await response.json()) as { expiresAt: number }
    expect(expiresAt).toBeLessThanOrEqual(Math.floor(Date.now() / 1000) + 120)
  })

  test('carries the editor’s saved language and appearance for the toolbar', async () => {
    const { headers } = await signedInUser('preview-preferences')
    await authedPost(headers, '/api/auth/update-user', {
      locale: 'de',
      theme: 'dark',
      colorScheme: 'mauve',
    })
    const { token } = (await (await mint(headers)).json()) as { token: string }
    expect(decodeJwt(token)['preferences']).toEqual({
      locale: 'de',
      theme: 'dark',
      colorScheme: 'mauve',
    })
  })

  test.each([site, config.AUTH_AUDIENCE])(
    'a token minted for %s is no API bearer',
    async (audience) => {
      const { headers } = await signedInUser('preview-bearer')
      const response = await mint(headers, audience)
      expect(response.status).toBe(200)
      const { token } = (await response.json()) as { token: string }
      const result = await runGraphQLQuery({
        query: '{ currentUserId }',
        headers: { authorization: `Bearer ${token}` },
      })
      expect(errorCode(result.errors)).toBe('UNAUTHENTICATED')
    },
  )
})
