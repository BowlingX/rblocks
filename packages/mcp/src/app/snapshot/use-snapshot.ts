'use client'

import { useCallback, useEffect, useState } from 'react'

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

const inFlight = new Map<string, Promise<SnapshotState>>()

/** One request per snapshot while it is pending, so a remount mid-flight (Strict Mode) does not ask twice. */
function readSnapshot(
  bridge: HostBridge,
  target: RenderTarget,
  attempt: number,
) {
  const key = `${attempt}:${JSON.stringify(target.snapshot)}`
  let pending = inFlight.get(key)
  if (!pending) {
    pending = bridge
      .callTool(
        'read_render_snapshot',
        { target: target.snapshot },
        AbortSignal.timeout(SNAPSHOT_TIMEOUT_MS),
      )
      .then(snapshotStateOf, (error: unknown) => failed(messageOf(error)))
      .finally(() => inFlight.delete(key))
    inFlight.set(key, pending)
  }
  return pending
}

/** Fetches the document JSON through the host, which re-issues the call on the authenticated session. */
export function useSnapshot(
  bridge: HostBridge | null,
  target: RenderTarget | null,
) {
  const [state, setState] = useState<SnapshotState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!bridge || !target) return
    let cancelled = false
    setState({ status: 'loading' })
    const run = async () => {
      const next = await readSnapshot(bridge, target, attempt)
      if (!cancelled) setState(next)
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [bridge, target, attempt])

  const retry = useCallback(() => setAttempt((count) => count + 1), [])
  return { ...state, retry }
}
