import type {
  ResolveFailure,
  StaticExternalData,
} from '@rblocks/core/cms/static'

import { cacheLife } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DegradedRenderReport } from './degraded-report'

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }))

function externalWith(failures: ResolveFailure[]): StaticExternalData {
  return { cachedResolve: vi.fn(), failures: Promise.resolve(failures) }
}

describe('DegradedRenderReport', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('logs one consolidated error and shortens the cache life when resolvers failed', async () => {
    const failures: ResolveFailure[] = [
      {
        resolver: 'asset',
        nodeId: 'node-1',
        fieldPath: 'image',
        message: 'boom',
      },
      {
        resolver: 'product',
        nodeId: 'node-2',
        fieldPath: 'hero.product',
        message: 'timeout',
      },
    ]

    const result = await DegradedRenderReport({
      external: externalWith(failures),
      scope: 'page "/pricing"',
    })

    expect(result).toBeNull()
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      '[blocks] static render for page "/pricing" degraded:',
      failures,
    )
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith({ revalidate: 30 })
  })

  it('does nothing when every resolver succeeded', async () => {
    const result = await DegradedRenderReport({
      external: externalWith([]),
      scope: 'page "/pricing"',
    })

    expect(result).toBeNull()
    expect(console.error).not.toHaveBeenCalled()
    expect(cacheLife).not.toHaveBeenCalled()
  })
})
