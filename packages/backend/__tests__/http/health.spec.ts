import { describe, expect, test } from 'vitest'

import { config } from '#config.js'

import { getTestApp, setup } from '../helpers/utils.js'

setup()

describe('healthz', () => {
  test('responds ok without authentication', async () => {
    const response = await getTestApp().request('/healthz')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      status: 'ok',
      version: config.RBLOCKS_VERSION,
    })
  })
})
