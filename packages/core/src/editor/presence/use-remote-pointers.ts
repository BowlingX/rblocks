'use client'

import { reuseUnchanged } from '#utils/reuse-unchanged.js'

import {
  computeRemotePointers,
  NO_POINTERS,
  pointerKey,
  type PresenceAwareness,
  type RemotePointer,
} from './pointer-presence.js'
import { useDocAwarenessSnapshot } from './use-awareness-snapshot.js'

const reusePointers = (prev: RemotePointer[], next: RemotePointer[]) =>
  reuseUnchanged(prev, next, pointerKey)

export function useRemotePointers(
  awareness: PresenceAwareness | null,
  docKey: string,
): RemotePointer[] {
  return useDocAwarenessSnapshot(
    awareness,
    docKey,
    NO_POINTERS,
    computeRemotePointers,
    reusePointers,
  )
}
