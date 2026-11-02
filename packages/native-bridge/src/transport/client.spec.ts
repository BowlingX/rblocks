import { expect, it, vi } from 'vitest'

import { type NativeMessages, nativeMessages } from '#protocol'

import type { BridgeTransport } from './transport.js'

import { BridgeError } from './bridge-error.js'
import { createBridgeClient } from './client.js'
import { createDispatcher, type MessageHandlers } from './dispatcher.js'
import { createMemoryChannel } from './memory.js'

function connected(handlers: MessageHandlers<NativeMessages> = {}) {
  const { page, native } = createMemoryChannel()
  page.listen(createDispatcher(nativeMessages, handlers))
  const post = vi.spyOn(native, 'post')
  return { native, post }
}

it('sends requests with fresh ids and resolves their result', async () => {
  const { native, post } = connected({
    'outline.dropTargets': ({ nodeIds }) => ({
      targets: nodeIds.map((targetId) => ({ targetId, position: 'after' })),
    }),
  })
  const client = createBridgeClient(nativeMessages, native)

  await expect(
    client.request('outline.dropTargets', { nodeIds: ['hero'] }),
  ).resolves.toEqual({ targets: [{ targetId: 'hero', position: 'after' }] })
  await client.request('outline.dropTargets', { nodeIds: ['footer'] })
  expect(post.mock.calls.map(([envelope]) => envelope)).toMatchObject([
    { id: 'req-1' },
    { id: 'req-2' },
  ])
})

it('takes the ids it is given', async () => {
  const { native, post } = connected({
    'history.undo': () => ({ ran: true }),
  })
  const client = createBridgeClient(nativeMessages, native, {
    nextId: () => 'native-7',
  })
  await client.request('history.undo', {})
  expect(post.mock.calls[0]?.[0]).toMatchObject({ id: 'native-7' })
})

it('emits events', async () => {
  const onSet = vi.fn()
  const { native } = connected({ 'selection.set': onSet })
  const client = createBridgeClient(nativeMessages, native)
  await expect(
    client.emit('selection.set', { nodeIds: ['hero'] }),
  ).resolves.toBeUndefined()
  expect(onSet).toHaveBeenCalledWith({ nodeIds: ['hero'] })
})

it('rejects with the error the other side answers', async () => {
  const { native } = connected()
  const client = createBridgeClient(nativeMessages, native)
  const answer = client.request('node.duplicate', { nodeId: 'hero' })
  await expect(answer).rejects.toBeInstanceOf(BridgeError)
  await expect(answer).rejects.toMatchObject({ code: 'unsupported' })
})

it('rejects an answer that does not match', async () => {
  const transport: BridgeTransport = {
    post: async () => ({ kind: 'reply' }),
    listen: () => () => {},
  }
  const client = createBridgeClient(nativeMessages, transport)
  await expect(client.emit('richtext.deactivate', {})).rejects.toMatchObject({
    code: 'invalid_envelope',
  })
})
