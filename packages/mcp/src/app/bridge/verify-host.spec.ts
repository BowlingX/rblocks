import { describe, expect, it, vi } from 'vitest'

import type { HostBridge } from './host-bridge.js'

import { verifyHost } from './verify-host.js'

function bridgeAnswering(result: unknown) {
  return {
    callTool: () => Promise.resolve(result),
  } as unknown as Pick<HostBridge, 'callTool'>
}

const fetchOk = vi.fn(() =>
  Promise.resolve(new Response(null, { status: 204 })),
)

const refuse = () => Promise.resolve(new Response(null, { status: 403 }))

describe('verifyHost', () => {
  it('passes a nonce from the host to the app origin', async () => {
    const ok = await verifyHost(
      bridgeAnswering({ content: [], structuredContent: { nonce: 'a.b' } }),
      '/verify',
      fetchOk,
    )
    expect(ok).toBe(true)
    expect(fetchOk).toHaveBeenCalledWith('/verify?n=a.b', {
      credentials: 'omit',
    })
  })

  it('fails closed on a refused nonce, an error result or a missing nonce', async () => {
    expect(
      await verifyHost(
        bridgeAnswering({ content: [], structuredContent: { nonce: 'x' } }),
        '/verify',
        refuse,
      ),
    ).toBe(false)
    expect(
      await verifyHost(
        bridgeAnswering({ content: [], isError: true }),
        '/verify',
        fetchOk,
      ),
    ).toBe(false)
    expect(
      await verifyHost(bridgeAnswering({ content: [] }), '/verify', fetchOk),
    ).toBe(false)
    expect(
      await verifyHost(
        { callTool: () => Promise.reject(new Error('offline')) },
        '/verify',
        fetchOk,
      ),
    ).toBe(false)
  })
})
