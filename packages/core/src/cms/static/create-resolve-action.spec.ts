import { describe, expect, it } from 'vitest'

import { createResolveAction } from './create-resolve-action.js'

const echo = { name: 'echo', adapter: async (inputs: unknown[]) => inputs }

describe('createResolveAction', () => {
  it('runs each request through the resolver of that name', async () => {
    const resolve = createResolveAction([echo])
    await expect(
      resolve([{ resolver: 'echo', inputs: [1, 2] }]),
    ).resolves.toEqual([{ data: [1, 2] }])
  })

  it('refuses a call larger than any page batches', async () => {
    const resolve = createResolveAction([echo])
    const requests = Array.from({ length: 65 }, () => ({
      resolver: 'echo',
      inputs: [1],
    }))
    await expect(resolve(requests)).rejects.toThrow(/at most/u)
  })

  it('answers an unknown resolver with an error for that request only', async () => {
    const resolve = createResolveAction([echo])
    await expect(
      resolve([
        { resolver: 'missing', inputs: [1] },
        { resolver: 'echo', inputs: [2] },
      ]),
    ).resolves.toEqual([
      { error: 'Resolver "missing" not found' },
      { data: [2] },
    ])
  })

  it('fails a request whose resolver outlasts the timeout, aborting its signal', async () => {
    let signal: AbortSignal | undefined
    const hanging = {
      name: 'hanging',
      adapter: (_inputs: unknown[], context: { signal: AbortSignal }) => {
        signal = context.signal
        return new Promise<unknown[]>(() => {})
      },
    }
    const resolve = createResolveAction([hanging, echo], { timeoutMs: 10 })
    await expect(
      resolve([
        { resolver: 'hanging', inputs: [1] },
        { resolver: 'echo', inputs: [2] },
      ]),
    ).resolves.toEqual([
      { error: 'Resolver "hanging" timed out' },
      { data: [2] },
    ])
    expect(signal?.aborted).toBe(true)
  })

  it('refuses two resolvers with one name', () => {
    expect(() => createResolveAction([echo, echo])).toThrow(
      'Resolver "echo" is registered twice.',
    )
  })
})
