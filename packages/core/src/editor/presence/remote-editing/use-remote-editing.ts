'use client'

import { isEqual } from 'es-toolkit'

import type { PresenceAwareness } from '../pointer-presence.js'

import {
  reconcileWith,
  useDocAwarenessSnapshot,
} from '../use-awareness-snapshot.js'
import {
  computeRemoteEditingTargets,
  NO_EDITING_TARGETS,
  type RemoteEditingTarget,
} from './remote-editing.js'

const reconcileTargets = reconcileWith<RemoteEditingTarget[]>(isEqual)

export function useRemoteEditing(
  awareness: PresenceAwareness | null,
  docKey: string,
): RemoteEditingTarget[] {
  return useDocAwarenessSnapshot(
    awareness,
    docKey,
    NO_EDITING_TARGETS,
    computeRemoteEditingTargets,
    reconcileTargets,
  )
}
