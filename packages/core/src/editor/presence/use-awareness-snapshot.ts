'use client'

import { useCallback, useRef, useSyncExternalStore } from 'react'

import type { PresenceAwareness } from './pointer-presence.js'

export function useAwarenessSnapshot<T>(
  awareness: PresenceAwareness | null,
  empty: T,
  compute: (awareness: PresenceAwareness) => T,
  same: (a: T, b: T) => boolean,
): T {
  const snapshotRef = useRef<T>(empty)

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!awareness) {
        snapshotRef.current = empty
        return () => {}
      }
      const update = () => {
        const next = compute(awareness)
        if (same(snapshotRef.current, next)) return
        snapshotRef.current = next
        onStoreChange()
      }
      update()
      awareness.on('change', update)
      return () => {
        awareness.off('change', update)
      }
    },
    [awareness, empty, compute, same],
  )

  const getSnapshot = useCallback(() => snapshotRef.current, [])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
