import { decodeJwt } from 'jose'
import { describe, expect, test, vi } from 'vitest'

import { PREVIEW_PERMISSIONS } from '#lib/preview-token.js'

import {
  authedPost,
  getAuthPool,
  getTestApp,
  revokeUserSessions,
  runGraphQLQuery,
  setUserRole,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()
const site = 'http://localhost:3000'

async function issue() {
  const { headers, userId } = await signedInUser('preview')
  const response = await authedPost(headers, '/api/auth/preview-token', {
    site,
  })
  expect(response.status).toBe(200)
  const { token, expiresAt } = (await response.json()) as {
    token: string
    expiresAt: number
  }
  return { headers, userId, token, expiresAt }
}

function read(token: string) {
  return runGraphQLQuery({
    query:
      '{ currentUserId currentUserPermissions documentItemsList(pPublished: false, pFirst: 1) { rowId } }',
    headers: { authorization: `Bearer ${token}` },
  })
}

describe('editor preview credentials', () => {
  test('requires an editor session and an explicitly allowed site', async () => {
    const response = await getTestApp().request('/api/auth/preview-token', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ site }),
    })
    expect(response.status).toBe(401)
    const { headers } = await signedInUser('preview-origin')
    expect(
      (
        await authedPost(headers, '/api/auth/preview-token', {
          site: 'https://untrusted.test',
        })
      ).status,
    ).toBe(403)
  })

  test('reads drafts as the editor with only read permissions', async () => {
    const { token, userId, expiresAt } = await issue()
    expect(expiresAt).toBeLessThanOrEqual(Math.floor(Date.now() / 1000) + 900)
    const result = await read(token)
    expect(result.errors).toBeUndefined()
    expect(result.data?.['currentUserId']).toBe(userId)
    expect(result.data?.['currentUserPermissions']).toEqual(
      expect.arrayContaining([...PREVIEW_PERMISSIONS]),
    )
    expect(result.data?.['currentUserPermissions']).not.toContain(
      'content_write',
    )
    const write = await runGraphQLQuery({
      query:
        'mutation { addTreeNode(input: { pSlug: "preview-denied" }) { clientMutationId } }',
      headers: { authorization: `Bearer ${token}` },
    })
    expect(write.errors).toBeDefined()
  })

  test('cannot exercise first-party account privileges without an OAuth client', async () => {
    const { token } = await issue()
    for (const query of [
      'mutation { removeAvatar(input: {}) { result } }',
      'mutation { revokeAppAccess(input: { pClientId: "preview-denied" }) { result } }',
    ]) {
      // Each account endpoint must reject before it can change or expose account data.
      // oxlint-disable-next-line no-await-in-loop
      const result = await runGraphQLQuery({
        query,
        headers: { authorization: `Bearer ${token}` },
      })
      expect(result.errors).toEqual([
        expect.objectContaining({
          message: "You don't have permission to do that.",
        }),
      ])
    }
  })

  test('stops reading when the editor logs out', async () => {
    const { token, userId } = await issue()
    await revokeUserSessions(userId)
    expect((await read(token)).errors).toBeDefined()
  })

  test('stops reading after permission loss or a ban', async () => {
    const first = await issue()
    await setUserRole(first.userId, 'service')
    expect((await read(first.token)).errors).toBeDefined()
    const second = await issue()
    await getAuthPool().query(
      'update app_auth."user" set banned = true where id = $1',
      [second.userId],
    )
    expect((await read(second.token)).errors).toBeDefined()
  })

  test('rejects expired tokens and bounds lifetime to the originating session', async () => {
    const { token, headers } = await issue()
    const claims = decodeJwt(token)
    const clock = vi
      .spyOn(Date, 'now')
      .mockReturnValue((claims.exp! + 1) * 1000)
    try {
      expect((await read(token)).errors).toBeDefined()
    } finally {
      clock.mockRestore()
    }
    await getAuthPool().query(
      'update app_auth."session" set "expiresAt" = now() + interval \'2 minutes\' where id = $1',
      [claims['sid']],
    )
    const response = await authedPost(
      headers,
      '/api/auth/preview-token?disableRefresh=true',
      { site },
    )
    expect(response.status).toBe(200)
    const renewed = (await response.json()) as { expiresAt: number }
    expect(renewed.expiresAt).toBeLessThanOrEqual(
      Math.floor(Date.now() / 1000) + 120,
    )
  })
})
