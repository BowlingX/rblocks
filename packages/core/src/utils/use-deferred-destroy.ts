'use client'

import { useEffect } from 'react'

import { scheduleAfterDomUpdate } from './schedule-after-dom-update.js'

interface Destroyable {
  destroy(): void
}

const FRAMELESS_DESTROY_DELAY = 1000

const deferred = new WeakMap<object, () => void>()

function cancelDestroy(resource: object) {
  deferred.get(resource)?.()
  deferred.delete(resource)
}

function destroy(resource: Destroyable) {
  cancelDestroy(resource)
  resource.destroy()
}

/** Destroys `resource` once the next frame ran, or a second passed without one, as a hidden page may render none. */
export function deferDestroy(resource: Destroyable) {
  cancelDestroy(resource)
  const run = () => destroy(resource)
  const cancelFrame = scheduleAfterDomUpdate(run)
  const timer = setTimeout(run, FRAMELESS_DESTROY_DELAY)
  deferred.set(resource, () => {
    cancelFrame()
    clearTimeout(timer)
  })
}

/** Destroys `resource` now when it unmounted and waits for its destroy, so a successor can take its place; false when it does not wait. */
export function destroyDeferred(resource: Destroyable) {
  if (!deferred.has(resource)) return false
  destroy(resource)
  return true
}

/** Destroys `resource` with `deferDestroy` after it unmounted; mounting it again before keeps it. */
export function useDeferredDestroy(resource: Destroyable | null) {
  useEffect(() => {
    if (!resource) return
    cancelDestroy(resource)
    return () => deferDestroy(resource)
  }, [resource])
}
