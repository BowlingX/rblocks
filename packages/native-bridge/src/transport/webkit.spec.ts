import { expect, it, vi } from 'vitest'

import { type WebkitHost, webkitTransport } from './webkit.js'

function nativeHost() {
  const postMessage = vi.fn(async (envelope: string) =>
    JSON.stringify({ echo: envelope }),
  )
  const host: WebkitHost = {
    webkit: { messageHandlers: { rblocks: { postMessage } } },
  }
  return { host, postMessage }
}

it.each([{}, { webkit: {} }, { webkit: { messageHandlers: {} } }])(
  'is null outside the native app (%o)',
  (host) => {
    expect(webkitTransport(host)).toBeNull()
  },
)

it('is null in a plain environment', () => {
  expect(webkitTransport()).toBeNull()
})

it('posts JSON text through the rblocks message handler and reads the answer from JSON text', async () => {
  const { host, postMessage } = nativeHost()
  const transport = webkitTransport(host)
  await expect(
    transport?.post({ kind: 'event', type: 'overlay' }),
  ).resolves.toEqual({
    echo: '{"kind":"event","type":"overlay"}',
  })
  expect(postMessage).toHaveBeenCalledExactlyOnceWith(
    '{"kind":"event","type":"overlay"}',
  )
})

it.each([null, undefined])(
  'takes no answer (%s) as null, as native acknowledges an event',
  async (answer) => {
    const postMessage = vi.fn(async () => answer)
    const transport = webkitTransport({
      webkit: { messageHandlers: { rblocks: { postMessage } } },
    })
    await expect(transport?.post({ kind: 'event' })).resolves.toBeNull()
  },
)

it('takes native envelopes through window.__rblocks', async () => {
  const { host } = nativeHost()
  const transport = webkitTransport(host)
  const stop = transport?.listen(async (envelope) => ({ got: envelope }))

  await expect(host.__rblocks?.dispatch('ping')).resolves.toEqual({
    got: 'ping',
  })
  stop?.()
  expect(host.__rblocks).toBeUndefined()
})

it('keeps a newer listener when an older one stops', () => {
  const { host } = nativeHost()
  const transport = webkitTransport(host)
  const stopOld = transport?.listen(async () => 'old')
  transport?.listen(async () => 'new')
  stopOld?.()
  expect(host.__rblocks).toBeDefined()
})
