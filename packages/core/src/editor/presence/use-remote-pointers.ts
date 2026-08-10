'use client'

import { useCallback } from 'react'

import {
  computeRemotePointers,
  NO_POINTERS,
  type PresenceAwareness,
  type RemotePointer,
  reuseRemotePointers,
} from './pointer-presence.js'
import { useAwarenessSnapshot } from './use-awareness-snapshot.js'

export function useRemotePointers(
  awareness: PresenceAwareness | null,
  docKey: string,
): RemotePointer[] {
  const compute = useCallback(
    (source: PresenceAwareness) => computeRemotePointers(source, docKey),
    [docKey],
  )
  return useAwarenessSnapshot(
    awareness,
    NO_POINTERS,
    compute,
    reuseRemotePointers,
  )
}
