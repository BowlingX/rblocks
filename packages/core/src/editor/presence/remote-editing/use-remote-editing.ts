'use client'

import { useCallback } from 'react'

import { isEqual } from 'es-toolkit'

import type { PresenceAwareness } from '../pointer-presence.js'

import { useAwarenessSnapshot } from '../use-awareness-snapshot.js'
import {
  computeRemoteEditingTargets,
  NO_EDITING_TARGETS,
  type RemoteEditingTarget,
} from './remote-editing.js'

export function useRemoteEditing(
  awareness: PresenceAwareness | null,
  docKey: string,
): RemoteEditingTarget[] {
  const compute = useCallback(
    (source: PresenceAwareness) => computeRemoteEditingTargets(source, docKey),
    [docKey],
  )
  return useAwarenessSnapshot(awareness, NO_EDITING_TARGETS, compute, isEqual)
}
