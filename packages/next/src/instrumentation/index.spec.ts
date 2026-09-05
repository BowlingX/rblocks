import { registerCacheInvalidations } from '@rblocks/core/cms/cache-invalidation'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createRegister } from './index.js'

vi.mock('@rblocks/core/cms/cache-invalidation', () => ({
  registerCacheInvalidations: vi.fn(),
}))

describe('createRegister', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.clearAllMocks()
  })

  it('does nothing outside the node runtime', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'edge')
    await createRegister()()
    expect(registerCacheInvalidations).not.toHaveBeenCalled()
  })

  it('subscribes with the loopback revalidate URL', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs')
    await createRegister({ paths: { api: '/api/cms' } })()
    expect(registerCacheInvalidations).toHaveBeenCalledWith(
      expect.objectContaining({
        revalidateUrl: 'http://localhost:3000/api/cms/revalidate',
        clientId: 'test',
      }),
    )
  })
})
