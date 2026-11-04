import { expect, it, vi } from 'vitest'

import { POINTER_CONFIGURATION } from '#__fixtures__/native-peer.js'
import {
  type Configure,
  message,
  pageMessages,
  PROTOCOL_VERSION,
} from '#protocol'
import { createDispatcher, createMemoryChannel } from '#transport'

import { createBridgeRuntime, type Hello } from './bridge-runtime.js'

const hello: Hello = {
  protocol: PROTOCOL_VERSION,
  capabilities: ['canvas'],
  surface: 'canvas',
  presets: [{ viewport: 'desktop', width: 1024, height: 768 }],
  locales: ['en'],
}

const configuration: Configure = {
  ...POINTER_CONFIGURATION,
  capabilities: ['canvas'],
}

function connected(answerHello: () => Configure = () => configuration) {
  const channel = createMemoryChannel()
  const events: unknown[] = []
  channel.native.listen(
    createDispatcher(pageMessages, {
      hello: answerHello,
      'session.renew': ({ reason }) => ({ renewed: reason === 'graphql' }),
      'document.status': (payload) => {
        events.push(payload)
      },
      'outline.reveal': ({ nodeId }) => {
        if (nodeId === 'missing') throw new Error('No such row')
        events.push(nodeId)
      },
    }),
  )
  const frames: (() => void)[] = []
  const onError = vi.fn()
  const runtime = createBridgeRuntime(channel.page, {
    onError,
    requestFrame: (callback) => frames.push(callback),
    cancelFrame: () => {},
  })
  return { channel, runtime, events, frames, onError }
}

it('opens with hello and takes the configuration native answers with', async () => {
  const { runtime } = connected()
  const onConfigure = vi.fn()
  await runtime.open(hello, onConfigure)
  expect(onConfigure).toHaveBeenCalledWith(configuration)
})

it('takes later configurations and answers native through the registered handlers', async () => {
  const { channel, runtime } = connected()
  const onConfigure = vi.fn()
  await runtime.open(hello, onConfigure)
  const undo = vi.fn(() => ({ ran: true }))
  const stop = runtime.handle({ 'history.undo': undo })
  const readOnly = { ...configuration, readOnly: true }
  await channel.native.post(message('configure', readOnly, 'c1'))
  expect(onConfigure).toHaveBeenLastCalledWith(readOnly)
  expect(await channel.native.post(message('history.undo', {}, 'u1'))).toEqual({
    kind: 'reply',
    type: 'history.undo',
    id: 'u1',
    result: { ran: true },
  })
  stop()
  expect(
    await channel.native.post(message('history.undo', {}, 'u2')),
  ).toMatchObject({ kind: 'error', error: { code: 'unsupported' } })
})

it('keeps a newer handler of a type when an older registration ends', async () => {
  const { channel, runtime } = connected()
  await runtime.open(hello, vi.fn())
  const stopFirst = runtime.handle({ 'history.redo': () => ({ ran: false }) })
  runtime.handle({ 'history.redo': () => ({ ran: true }) })
  stopFirst()
  expect(
    await channel.native.post(message('history.redo', {}, 'r1')),
  ).toMatchObject({ result: { ran: true } })
})

it('reports frame channels through the client and stops answering once closed', async () => {
  const { channel, runtime, events, frames } = connected()
  await runtime.open(hello, vi.fn())
  const status = {
    status: 'idle',
    target: null,
    removed: false,
    connection: null,
    sync: null,
    history: { canUndo: false, canRedo: false },
  } as const
  runtime.scheduler.channel('document.status', () => status)
  frames.shift()?.()
  await vi.waitFor(() => expect(events).toEqual([status]))
  runtime.close()
  await expect(
    channel.native.post(message('history.undo', {}, 'u1')),
  ).rejects.toThrow('Nothing listens')
})

it('emits events and reports the ones native refused', async () => {
  const { runtime, events, onError } = connected()
  await runtime.open(hello, vi.fn())
  runtime.emit('outline.reveal', { nodeId: 'n1' })
  runtime.emit('outline.reveal', { nodeId: 'missing' })
  await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce())
  expect(events).toEqual(['n1'])
  expect(onError.mock.calls[0]?.[0]).toMatchObject({ code: 'internal' })
})

it('holds what it reports until native answered hello', async () => {
  const { runtime, events } = connected()
  runtime.emit('outline.reveal', { nodeId: 'early' })
  await new Promise((resolve) => setTimeout(resolve))
  expect(events).toEqual([])
  await runtime.open(hello, vi.fn())
  await vi.waitFor(() => expect(events).toEqual(['early']))
})

it('asks native once it answered hello', async () => {
  const { runtime } = connected()
  const renewal = runtime.request('session.renew', { reason: 'graphql' })
  const settled = vi.fn()
  void renewal.then(settled)
  await new Promise((resolve) => setTimeout(resolve))
  expect(settled).not.toHaveBeenCalled()
  await runtime.open(hello, vi.fn())
  expect(await renewal).toEqual({ renewed: true })
  expect(
    await runtime.request('session.renew', { reason: 'collaboration' }),
  ).toEqual({ renewed: false })
})

it('rejects what waits for native once native refused hello', async () => {
  const { runtime, events, onError } = connected(() => {
    throw new Error('Unsupported protocol')
  })
  const renewal = runtime.request('session.renew', { reason: 'graphql' })
  runtime.emit('outline.reveal', { nodeId: 'early' })
  await expect(runtime.open(hello, vi.fn())).rejects.toMatchObject({
    code: 'internal',
  })
  await expect(renewal).rejects.toMatchObject({ code: 'internal' })
  await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce())
  expect(events).toEqual([])
})

it('holds back what it sends after a hold until released, but not what it sent before', async () => {
  const { runtime, events } = connected()
  await runtime.open(hello, vi.fn())
  runtime.emit('outline.reveal', { nodeId: 'before' })
  const release = runtime.hold()
  runtime.emit('outline.reveal', { nodeId: 'held' })
  const renewal = runtime.request('session.renew', { reason: 'graphql' })
  const settled = vi.fn()
  void renewal.then(settled)
  await new Promise((resolve) => setTimeout(resolve))
  expect(events).toEqual(['before'])
  expect(settled).not.toHaveBeenCalled()
  release()
  await vi.waitFor(() => expect(events).toEqual(['before', 'held']))
  expect(await renewal).toEqual({ renewed: true })
})
