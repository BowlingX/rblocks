import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { openOwnerClient } from '../helpers/pg-session.js'
import { seedAssetRow, uploadFixture } from '../helpers/storage.js'
import {
  createTestUser,
  getTestApp,
  loginTestUser,
  setup,
} from '../helpers/utils.js'

setup()

function proxyRequest(id: string, headers?: Headers, options = '') {
  return getTestApp().request(`/api/assets/${id}/proxy${options}`, {
    method: 'GET',
    headers,
  })
}

describe('asset proxy route', () => {
  let authHeaders: Headers
  const imageId = randomUUID()
  const imageKey = `test/${imageId}.png`
  const pdfId = randomUUID()
  const deletedId = randomUUID()

  beforeAll(async () => {
    const user = await createTestUser('asset-proxy@test.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers

    await uploadFixture(imageKey, 'tiny.png', 'image/png')

    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id: imageId,
      state: 'ready',
      storageKey: imageKey,
      contentType: 'image/png',
      sizeBytes: 100,
    })
    await seedAssetRow(owner.client, {
      id: pdfId,
      state: 'ready',
      storageKey: `test/${pdfId}.pdf`,
      contentType: 'application/pdf',
      sizeBytes: 100,
    })
    await seedAssetRow(owner.client, {
      id: deletedId,
      state: 'ready',
      storageKey: `test/${deletedId}.png`,
      contentType: 'image/png',
      sizeBytes: 100,
      deletedAt: new Date().toISOString(),
    })
  })

  test('rejects malformed ids with 400', async () => {
    const res = await proxyRequest('not-a-uuid', authHeaders)
    expect(res.status).toBe(400)
  })

  test('requires an authenticated session', async () => {
    const res = await proxyRequest(imageId)
    expect(res.status).toBe(401)
  })

  test('returns 404 for unknown, deleted and non-image assets', async () => {
    expect((await proxyRequest(randomUUID(), authHeaders)).status).toBe(404)
    expect((await proxyRequest(deletedId, authHeaders)).status).toBe(404)
    expect((await proxyRequest(pdfId, authHeaders)).status).toBe(404)
  })

  test('streams a processed image for a ready image with the transform applied', async () => {
    const res = await proxyRequest(imageId, authHeaders, '/w:200/f:webp')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toMatch(/^image\//u)
    expect(res.headers.get('content-security-policy')).toMatch(/sandbox/u)
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    const body = await res.arrayBuffer()
    expect(body.byteLength).toBeGreaterThan(0)
  })

  test('rejects non-allowlisted and source-shaped imgproxy options with 400', async () => {
    expect((await proxyRequest(imageId, authHeaders, '/raw:1')).status).toBe(
      400,
    )
    const smuggled = Buffer.from('s3://other/secret').toString('base64url')
    expect(
      (await proxyRequest(imageId, authHeaders, `/w:800/${smuggled}`)).status,
    ).toBe(400)
  })

  test('streams a per-value edit chain', async () => {
    const res = await proxyRequest(
      imageId,
      authHeaders,
      '/c:0.5:0:fp:0.25:0.5/g:fp:0.5:0.5/rot:90/fl:1:0/w:200/f:webp',
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toMatch(/^image\//u)
  })

  // This route signs whatever a client sends, so the edit options need the
  // same scrutiny as the rest of the allowlist.
  test.each([
    // Pro-only and pixel-offset gravities must stay out of reach.
    '/g:obj:face',
    '/g:ce:10:10',
    '/g:no:10:20',
    // An absolute-pixel crop, and the extent imgproxy reads as one pixel.
    '/c:200:200:fp:0.5:0.5',
    '/c:1:1:fp:0.5:0.5',
    // A crop with no inline gravity would silently borrow the global one,
    // which is in output space while the crop is in source space.
    '/c:0.5:0.5',
    '/rot:45',
    '/fl:2:0',
  ])('rejects %s with 400', async (options) => {
    expect((await proxyRequest(imageId, authHeaders, options)).status).toBe(400)
  })
})
