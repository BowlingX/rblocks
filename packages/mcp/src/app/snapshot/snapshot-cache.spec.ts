import { describe, expect, it, vi } from 'vitest'

import type { RenderTarget } from '#tools/render/target.js'

import type { HostBridge } from '../bridge/host-bridge.js'

import { messages } from '../app.lang.js'
import { snapshotPromise } from './snapshot-cache.js'

function target(): RenderTarget {
  return {
    kind: 'component',
    name: 'Hero',
    snapshot: { kind: 'component', type: 'hero', props: {} },
  }
}

function bridge() {
  const callTool = vi.fn(() =>
    Promise.resolve({
      content: [],
      structuredContent: { document: { root: [] } },
    }),
  )
  return { bridge: { callTool } as unknown as HostBridge, callTool }
}

describe('snapshotPromise', () => {
  it('reads once per target object, however often it is asked', async () => {
    const { bridge: link, callTool } = bridge()
    const one = target()
    const first = snapshotPromise(link, one, 0)
    expect(snapshotPromise(link, one, 0)).toBe(first)
    await expect(first).resolves.toMatchObject({ status: 'ready' })
    expect(callTool).toHaveBeenCalledTimes(1)
  })

  it('reads again for a new target or a retry', async () => {
    const { bridge: link, callTool } = bridge()
    const one = target()
    snapshotPromise(link, one, 0)
    snapshotPromise(link, target(), 0)
    snapshotPromise(link, one, 1)
    expect(callTool).toHaveBeenCalledTimes(3)
  })

  it('turns a failed call into a translated error state instead of rejecting', async () => {
    const link = {
      callTool: () => Promise.reject(new Error('offline')),
    } as unknown as HostBridge
    await expect(snapshotPromise(link, target(), 0)).resolves.toEqual({
      status: 'error',
      message: messages.toolFailed,
    })
  })
})
