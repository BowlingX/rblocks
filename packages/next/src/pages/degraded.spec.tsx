import type {
  ResolveFailure,
  StaticExternalData,
} from '@rblocks/core/cms/static'

import { cacheLife } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { defineTestApp } from '../__fixtures__/app.js'
import { DegradedRenderReport } from './degraded.js'

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }))

const onDegraded = vi.fn()
const site = defineTestApp({ id: 'degraded-spec', onDegraded })

function externalWith(failures: ResolveFailure[]): StaticExternalData {
  return { cachedResolve: vi.fn(), failures: Promise.resolve(failures) }
}

describe('DegradedRenderReport', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reports once and shortens the cache life when resolvers failed', async () => {
    const failures: ResolveFailure[] = [
      {
        resolver: 'asset',
        nodeId: 'node-1',
        fieldPath: 'image',
        message: 'boom',
      },
    ]
    const result = await DegradedRenderReport({
      appId: site.id,
      external: externalWith(failures),
      scope: 'page "/pricing"',
    })
    expect(result).toBeNull()
    expect(onDegraded).toHaveBeenCalledExactlyOnceWith(
      'static render for page "/pricing"',
      failures,
    )
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('cms-degraded')
  })

  it('does nothing when every resolver succeeded', async () => {
    const result = await DegradedRenderReport({
      appId: site.id,
      external: externalWith([]),
      scope: 'page "/pricing"',
    })
    expect(result).toBeNull()
    expect(onDegraded).not.toHaveBeenCalled()
    expect(cacheLife).not.toHaveBeenCalled()
  })

  it('names the missing site when nothing registered it', async () => {
    await expect(
      DegradedRenderReport({
        appId: 'nope',
        external: externalWith([
          { resolver: 'x', nodeId: 'n', fieldPath: 'f', message: 'm' },
        ]),
        scope: 'page',
      }),
    ).rejects.toThrow('no app "nope"')
  })
})
