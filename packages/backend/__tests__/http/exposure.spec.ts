import { describe, expect, test } from 'vitest'

import { getTestApp, setup } from '../helpers/utils.js'

setup()

describe('public surface', () => {
  test('serves no GraphQL IDE at the root', async () => {
    const response = await getTestApp().request('/', {
      headers: { accept: 'text/html' },
    })

    expect(await response.text()).not.toContain('Ruru')
  })

  test('serves no reference of the auth API', async () => {
    const response = await getTestApp().request('/api/auth/reference')

    expect(response.status).toBe(404)
  })

  test('sends security headers that leave cross-origin embedding to the routes', async () => {
    const response = await getTestApp().request('/healthz')

    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('x-frame-options')).toBe('DENY')
    expect(response.headers.get('referrer-policy')).toBe('no-referrer')
    expect(response.headers.get('cross-origin-resource-policy')).toBeNull()
    expect(response.headers.get('cross-origin-opener-policy')).toBeNull()
    expect(response.headers.get('strict-transport-security')).toBeNull()
  })
})
