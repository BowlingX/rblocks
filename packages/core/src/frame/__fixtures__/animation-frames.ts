import { vi } from 'vitest'

const queued = new Map<number, FrameRequestCallback>()
let nextId = 1

/** Queues animation frame callbacks until `runAnimationFrame` runs them. */
export function installAnimationFrames() {
  queued.clear()
  nextId = 1
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    queued.set(nextId, callback)
    return nextId++
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => queued.delete(id))
}

/** Runs the callbacks queued so far, as one animation frame does. */
export function runAnimationFrame() {
  const callbacks = [...queued.values()]
  queued.clear()
  for (const callback of callbacks) callback(0)
}
