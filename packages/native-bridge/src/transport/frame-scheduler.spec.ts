import { afterEach, expect, it, vi } from 'vitest'

import { createFrameScheduler } from './frame-scheduler.js'

function frames() {
  const pending = new Map<number, () => void>()
  let next = 0
  return {
    requestFrame: vi.fn((callback: () => void) => {
      pending.set(++next, callback)
      return next
    }),
    cancelFrame: vi.fn((handle: number) => {
      pending.delete(handle)
    }),
    get pending() {
      return pending.size
    },
    run() {
      const callbacks = [...pending.values()]
      pending.clear()
      for (const callback of callbacks) callback()
    },
  }
}

const failed = new Error('native is gone')

function throwing(): never {
  throw failed
}

function scheduler() {
  const clock = frames()
  const send = vi.fn()
  const frameScheduler = createFrameScheduler({
    send,
    onError: vi.fn(),
    requestFrame: clock.requestFrame,
    cancelFrame: clock.cancelFrame,
  })
  return { clock, send, frameScheduler }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

it('reports a new channel on the next frame', () => {
  const { clock, send, frameScheduler } = scheduler()
  frameScheduler.channel('selection.changed', () => ({ nodeIds: ['hero'] }))
  expect(send).not.toHaveBeenCalled()
  clock.run()
  expect(send).toHaveBeenCalledWith('selection.changed', {
    nodeIds: ['hero'],
  })
})

it('coalesces invalidations into one measure per frame', () => {
  const { clock, send, frameScheduler } = scheduler()
  let nodeIds = ['hero']
  const measure = vi.fn(() => ({ nodeIds }))
  const selection = frameScheduler.channel('selection.changed', measure)
  clock.run()
  nodeIds = ['footer']
  selection.invalidate()
  selection.invalidate()
  expect(clock.requestFrame).toHaveBeenCalledTimes(2)
  clock.run()
  expect(measure).toHaveBeenCalledTimes(2)
  expect(send).toHaveBeenLastCalledWith('selection.changed', {
    nodeIds: ['footer'],
  })
})

it('sends only what changed', () => {
  const { clock, send, frameScheduler } = scheduler()
  const selection = frameScheduler.channel('selection.changed', () => ({
    nodeIds: ['hero'],
  }))
  clock.run()
  selection.invalidate()
  clock.run()
  expect(send).toHaveBeenCalledOnce()
})

it('skips a first measure that another message sent already', () => {
  const { clock, send, frameScheduler } = scheduler()
  let nodeIds = ['hero']
  const selection = frameScheduler.channel(
    'selection.changed',
    () => ({ nodeIds }),
    { nodeIds: ['hero'] },
  )
  clock.run()
  expect(send).not.toHaveBeenCalled()
  nodeIds = ['footer']
  selection.invalidate()
  clock.run()
  expect(send).toHaveBeenCalledWith('selection.changed', {
    nodeIds: ['footer'],
  })
})

it('flushes now and drops the pending frame', () => {
  const { clock, send, frameScheduler } = scheduler()
  frameScheduler.channel('selection.changed', () => ({ nodeIds: [] }))
  frameScheduler.flush()
  expect(send).toHaveBeenCalledOnce()
  expect(clock.cancelFrame).toHaveBeenCalledWith(1)
  expect(clock.pending).toBe(0)
  frameScheduler.flush()
  expect(send).toHaveBeenCalledOnce()
})

it('allows one channel per type', () => {
  const { frameScheduler } = scheduler()
  frameScheduler.channel('selection.changed', () => ({ nodeIds: [] }))
  expect(() =>
    frameScheduler.channel('selection.changed', () => ({ nodeIds: [] })),
  ).toThrow('selection.changed exists already')
})

it('stops a disposed channel', () => {
  const { clock, send, frameScheduler } = scheduler()
  const selection = frameScheduler.channel('selection.changed', () => ({
    nodeIds: [],
  }))
  selection.dispose()
  selection.invalidate()
  clock.run()
  expect(send).not.toHaveBeenCalled()
  const again = frameScheduler.channel('selection.changed', () => ({
    nodeIds: ['hero'],
  }))
  selection.dispose()
  again.invalidate()
  clock.run()
  expect(send).toHaveBeenCalledOnce()
})

it('reports every channel when one throws, then rethrows', () => {
  const { clock, send, frameScheduler } = scheduler()
  frameScheduler.channel('outline.reveal', () => {
    throw new Error('detached')
  })
  frameScheduler.channel('selection.changed', () => ({ nodeIds: [] }))
  expect(() => clock.run()).toThrow('detached')
  expect(send).toHaveBeenCalledWith('selection.changed', { nodeIds: [] })
})

it('holds every report while stopped and sends it once started again', () => {
  const { clock, send, frameScheduler } = scheduler()
  const selection = frameScheduler.channel('selection.changed', () => ({
    nodeIds: [],
  }))
  frameScheduler.stop()
  expect(clock.pending).toBe(0)
  selection.invalidate()
  frameScheduler.channel('outline.reveal', () => ({ nodeId: 'hero' }))
  frameScheduler.stop()
  expect(clock.pending).toBe(0)
  expect(clock.cancelFrame).toHaveBeenCalledOnce()
  frameScheduler.start()
  frameScheduler.start()
  expect(clock.pending).toBe(1)
  clock.run()
  expect(send).toHaveBeenCalledTimes(2)
})

it('starts without a frame when nothing waits for one', () => {
  const { clock, frameScheduler } = scheduler()
  frameScheduler.channel('selection.changed', () => ({ nodeIds: [] }))
  clock.run()
  frameScheduler.stop()
  frameScheduler.start()
  expect(clock.pending).toBe(0)
})

it('uses animation frames by default', () => {
  const requestAnimationFrame = vi.fn(() => 4)
  const cancelAnimationFrame = vi.fn()
  vi.stubGlobal('requestAnimationFrame', requestAnimationFrame)
  vi.stubGlobal('cancelAnimationFrame', cancelAnimationFrame)
  const frameScheduler = createFrameScheduler({
    send: vi.fn(),
    onError: vi.fn(),
  })
  frameScheduler.channel('selection.changed', () => ({ nodeIds: [] }))
  frameScheduler.stop()
  expect(requestAnimationFrame).toHaveBeenCalledOnce()
  expect(cancelAnimationFrame).toHaveBeenCalledWith(4)
})

it.each([
  ['threw', () => vi.fn().mockImplementationOnce(throwing)],
  ['rejected', () => vi.fn().mockRejectedValueOnce(failed)],
])('sends again after a send %s', async (_name, makeSend) => {
  const clock = frames()
  const send = makeSend()
  const onError = vi.fn()
  const frameScheduler = createFrameScheduler({
    send,
    onError,
    requestFrame: clock.requestFrame,
    cancelFrame: clock.cancelFrame,
  })
  const selection = frameScheduler.channel('selection.changed', () => ({
    nodeIds: [],
  }))
  clock.run()
  await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(failed))
  selection.invalidate()
  clock.run()
  expect(send).toHaveBeenCalledTimes(2)
})
