import type { RenderTarget } from '#tools/render/target.js'

import type { HostBridge } from '../bridge/host-bridge.js'

import { callToolSafely } from '../bridge/host-bridge.js'
import { type SnapshotState, snapshotStateOf } from './snapshot-state.js'

const SNAPSHOT_TIMEOUT_MS = 30_000

function readSnapshot(bridge: HostBridge, target: RenderTarget) {
  return callToolSafely(
    bridge,
    'read_render_snapshot',
    { target: target.snapshot },
    SNAPSHOT_TIMEOUT_MS,
  ).then(snapshotStateOf)
}

interface Cached {
  attempt: number
  promise: Promise<SnapshotState>
}

const cache = new WeakMap<RenderTarget, Cached>()

/** Stable per target object, so a re-render never re-reads; a retry is a new attempt. */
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

/** A refresh answers with the document too, so its target starts out already read. */
export function seedSnapshot(target: RenderTarget, state: SnapshotState) {
  cache.set(target, { attempt: 0, promise: Promise.resolve(state) })
}
