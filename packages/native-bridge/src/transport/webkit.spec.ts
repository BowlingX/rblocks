import { expect, it, vi } from 'vitest'

import { type WebkitHost, webkitTransport } from './webkit.js'

function nativeHost() {
  const postMessage = vi.fn(async (envelope: object) => ({ echo: envelope }))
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

it('posts through the rblocks message handler', async () => {
  const { host, postMessage } = nativeHost()
  const transport = webkitTransport(host)
  await expect(transport?.post({ kind: 'event' })).resolves.toEqual({
    echo: { kind: 'event' },
  })
  expect(postMessage).toHaveBeenCalledOnce()
})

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
