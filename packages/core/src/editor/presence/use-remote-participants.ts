'use client'

import { use, useCallback } from 'react'

import { isEqual } from 'es-toolkit'

import { PresenceAvatarBase } from '#sync/presence-avatar-base.js'

import type { PresenceAwareness } from './pointer-presence.js'

import {
  computeRemoteParticipants,
  NO_PARTICIPANTS,
  type RemoteParticipant,
} from './participants.js'
import {
  reconcileWith,
  useAwarenessSnapshot,
} from './use-awareness-snapshot.js'

const reconcileParticipants = reconcileWith<RemoteParticipant[]>(isEqual)

export function useRemoteParticipants(
  awareness: PresenceAwareness | null,
): RemoteParticipant[] {
  const avatarBase = use(PresenceAvatarBase)
  const compute = useCallback(
    (source: PresenceAwareness) =>
      computeRemoteParticipants(source, avatarBase),
    [avatarBase],
  )
  return useAwarenessSnapshot(
    awareness,
    NO_PARTICIPANTS,
    compute,
    reconcileParticipants,
  )
}
