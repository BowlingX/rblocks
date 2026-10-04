'use client'

import {
  computeRemotePointers,
  NO_POINTERS,
  type PresenceAwareness,
  type RemotePointer,
  reuseRemotePointers,
} from './pointer-presence.js'
import { useDocAwarenessSnapshot } from './use-awareness-snapshot.js'

export function useRemotePointers(
  awareness: PresenceAwareness | null,
  docKey: string,
): RemotePointer[] {
  return useDocAwarenessSnapshot(
    awareness,
    docKey,
    NO_POINTERS,
    computeRemotePointers,
    reuseRemotePointers,
  )
}
