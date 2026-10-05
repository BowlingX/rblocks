import { describe, expect, it, vi } from 'vitest'

import type { ResolveRequest } from './types.js'

import { composeResolveAction } from './compose-resolve-action.js'

describe('composeResolveAction', () => {
  it('handles overrides locally, forwards the rest, and preserves order', async () => {
    const base = vi.fn(async (requests: ResolveRequest[]) =>
      requests.map((r) => ({ data: [`base:${r.resolver}`] })),
    )
    const override = vi.fn(async (inputs: unknown[]) =>
      inputs.map((i) => `local:${String(i)}`),
    )
    const action = composeResolveAction(base, [
      { name: 'blocks:asset', adapter: override },
    ])

    const out = await action([
      { resolver: 'imageMeta', inputs: ['x'] },
      { resolver: 'blocks:asset', inputs: ['a', 'b'] },
      { resolver: 'clock', inputs: ['y'] },
    ])

    expect(base).toHaveBeenCalledTimes(1)
    expect(base.mock.calls[0]![0].map((r) => r.resolver)).toEqual([
      'imageMeta',
      'clock',
    ])
    expect(override).toHaveBeenCalledWith(['a', 'b'], expect.anything())
    expect(out).toEqual([
      { data: ['base:imageMeta'] },
      { data: ['local:a', 'local:b'] },
      { data: ['base:clock'] },
    ])
  })

  it('returns an error response when an override throws', async () => {
    const override = vi.fn(() => Promise.reject(new Error('boom')))
    const action = composeResolveAction(undefined, [
      { name: 'blocks:asset', adapter: override },
    ])
    const out = await action([{ resolver: 'blocks:asset', inputs: ['a'] }])
    expect(out[0]).toEqual({ error: 'boom' })
  })

  it('maps a rejecting base onto forwarded requests only', async () => {
    const base = vi.fn(() => Promise.reject(new Error('offline')))
    const override = vi.fn(async (inputs: unknown[]) =>
      inputs.map((i) => `local:${String(i)}`),
    )
    const action = composeResolveAction(base, [
      { name: 'blocks:asset', adapter: override },
    ])

    const out = await action([
      { resolver: 'imageMeta', inputs: ['x'] },
      { resolver: 'blocks:asset', inputs: ['a'] },
      { resolver: 'clock', inputs: ['y'] },
    ])

    expect(out).toEqual([
      { error: 'offline' },
      { data: ['local:a'] },
      { error: 'offline' },
    ])
  })
})
