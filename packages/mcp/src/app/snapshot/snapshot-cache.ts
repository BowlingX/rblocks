import type { RenderTarget } from '#tools/render/target.js'

import type { HostBridge } from '../bridge/host-bridge.js'

import { messages } from '../app.lang.js'
import {
  type SnapshotState,
  failed,
  snapshotStateOf,
} from './snapshot-state.js'

const SNAPSHOT_TIMEOUT_MS = 30_000

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : messages.unreadable
}

function readSnapshot(bridge: HostBridge, target: RenderTarget) {
  return bridge
    .callTool(
      'read_render_snapshot',
      { target: target.snapshot },
      AbortSignal.timeout(SNAPSHOT_TIMEOUT_MS),
    )
    .then(snapshotStateOf, (error: unknown) => failed(messageOf(error)))
}

interface Cached {
  attempt: number
  promise: Promise<SnapshotState>
}

const cache = new WeakMap<RenderTarget, Cached>()

/**
 * One promise per target object, stable across renders and remounts so it can
 * be read with `use()`; a new tool result is a new target, and a retry a new attempt.
 */
export function snapshotPromise(
  bridge: HostBridge,
  target: RenderTarget,
  attempt: number,
) {
  const hit = cache.get(target)
  if (hit?.attempt === attempt) return hit.promise
  const promise = readSnapshot(bridge, target)
  cache.set(target, { attempt, promise })
  return promise
}
