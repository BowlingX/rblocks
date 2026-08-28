import { describe, expect, it, vi } from 'vitest'

import { memoizedSnapshot, snapshotScopeOf } from './snapshot-memo.js'

const document = { root: [] }

describe('memoizedSnapshot', () => {
  it('builds once per scope and arguments within the window', async () => {
    const build = vi.fn(() => Promise.resolve(document))
    const scope = snapshotScopeOf('token-a')
    await memoizedSnapshot(scope, { type: 'hero' }, build, 1000)
    await memoizedSnapshot(scope, { type: 'hero' }, build, 2000)
    expect(build).toHaveBeenCalledTimes(1)
  })

  it('keeps tokens and arguments apart and expires entries', async () => {
    const build = vi.fn(() => Promise.resolve(document))
    await memoizedSnapshot(snapshotScopeOf('a'), { type: 'x' }, build, 1000)
    await memoizedSnapshot(snapshotScopeOf('b'), { type: 'x' }, build, 1000)
    await memoizedSnapshot(snapshotScopeOf('a'), { type: 'y' }, build, 1000)
    await memoizedSnapshot(snapshotScopeOf('a'), { type: 'x' }, build, 100_000)
    expect(build).toHaveBeenCalledTimes(4)
  })

  it('keeps a newer build when an older one fails late', async () => {
    let failFirst!: (error: Error) => void
    const first = new Promise<typeof document>((_, reject) => {
      failFirst = reject
    })
    const build = vi
      .fn<() => Promise<typeof document>>()
      .mockReturnValueOnce(first)
      .mockResolvedValue(document)
    const scope = snapshotScopeOf('d')
    const stale = memoizedSnapshot(scope, {}, build, 1000)
    const fresh = memoizedSnapshot(scope, {}, build, 100_000)
    failFirst(new Error('late'))
    await expect(stale).rejects.toThrow('late')
    expect(memoizedSnapshot(scope, {}, build, 100_001)).toBe(fresh)
  })

  it('forgets a failed build', async () => {
    const build = vi
      .fn<() => Promise<typeof document>>()
      .mockRejectedValueOnce(new Error('nope'))
      .mockResolvedValueOnce(document)
    const scope = snapshotScopeOf('c')
    await expect(memoizedSnapshot(scope, {}, build, 1000)).rejects.toThrow(
      'nope',
    )
    await expect(memoizedSnapshot(scope, {}, build, 1000)).resolves.toBe(
      document,
    )
  })
})
