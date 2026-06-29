import { describe, expect, test, vi } from 'vitest'

import { createRevalidateRouteHandler } from '../revalidate-route.js'

const SECRET = 'test-secret'

function makeRequest(body: unknown, auth?: string) {
  return new Request('http://localhost/api/revalidate', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(auth ? { authorization: auth } : {}),
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

describe('createRevalidateRouteHandler', () => {
  test('rejects a missing bearer token with 401', async () => {
    const revalidate = vi.fn()
    const handler = createRevalidateRouteHandler({ secret: SECRET, revalidate })
    const res = await handler(makeRequest({ tags: ['page:/x'] }))
    expect(res.status).toBe(401)
    expect(revalidate).not.toHaveBeenCalled()
  })

  test('rejects a wrong bearer token with 401', async () => {
    const revalidate = vi.fn()
    const handler = createRevalidateRouteHandler({ secret: SECRET, revalidate })
    const res = await handler(makeRequest({ tags: ['page:/x'] }, 'Bearer nope'))
    expect(res.status).toBe(401)
    expect(revalidate).not.toHaveBeenCalled()
  })

  test('rejects an empty tag list with 400', async () => {
    const revalidate = vi.fn()
    const handler = createRevalidateRouteHandler({ secret: SECRET, revalidate })
    const res = await handler(makeRequest({ tags: [] }, `Bearer ${SECRET}`))
    expect(res.status).toBe(400)
    expect(revalidate).not.toHaveBeenCalled()
  })

  test('rejects a malformed JSON body with 400', async () => {
    const revalidate = vi.fn()
    const handler = createRevalidateRouteHandler({ secret: SECRET, revalidate })
    const res = await handler(makeRequest('not-json', `Bearer ${SECRET}`))
    expect(res.status).toBe(400)
    expect(revalidate).not.toHaveBeenCalled()
  })

  test('revalidates each tag once and reports the count', async () => {
    const revalidate = vi.fn()
    const handler = createRevalidateRouteHandler({ secret: SECRET, revalidate })
    const tags = ['page:/a', 'variant:v1', 'symbol:s1']
    const res = await handler(makeRequest({ tags }, `Bearer ${SECRET}`))
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ revalidated: 3 })
    expect(revalidate).toHaveBeenCalledTimes(3)
    expect(revalidate.mock.calls.map((call) => call[0])).toEqual(tags)
  })
})
