'use client'

import { useCallback, useRef, useSyncExternalStore } from 'react'

import type { PresenceAwareness } from './pointer-presence.js'

export function reconcileWith<T>(same: (a: T, b: T) => boolean) {
  return (prev: T, next: T) => (same(prev, next) ? prev : next)
}

export function useAwarenessSnapshot<T>(
  awareness: PresenceAwareness | null,
  empty: T,
  compute: (awareness: PresenceAwareness) => T,
  reconcile: (prev: T, next: T) => T,
) {
  const snapshotRef = useRef<T>(empty)

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!awareness) {
        snapshotRef.current = empty
        return () => {}
      }
      const update = () => {
        const next = reconcile(snapshotRef.current, compute(awareness))
        if (next === snapshotRef.current) return
        snapshotRef.current = next
        onStoreChange()
      }
      update()
      awareness.on('change', update)
      return () => {
        awareness.off('change', update)
      }
    },
    [awareness, empty, compute, reconcile],
  )

  const getSnapshot = useCallback(() => snapshotRef.current, [])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/** {@link useAwarenessSnapshot} for state computed per document. */
export function useDocAwarenessSnapshot<T>(
  awareness: PresenceAwareness | null,
  docKey: string,
  empty: T,
  compute: (awareness: PresenceAwareness, docKey: string) => T,
  reconcile: (prev: T, next: T) => T,
) {
  const computeForDoc = useCallback(
    (source: PresenceAwareness) => compute(source, docKey),
    [compute, docKey],
  )
  return useAwarenessSnapshot(awareness, empty, computeForDoc, reconcile)
}
