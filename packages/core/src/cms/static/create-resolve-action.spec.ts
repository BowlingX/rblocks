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

  it('refuses two resolvers with one name', () => {
    expect(() => createResolveAction([echo, echo])).toThrow(
      'Resolver "echo" is registered twice.',
    )
  })
})
