'use client'

import type { PresenceAwareness } from './pointer-presence.js'

import {
  computeRemoteParticipants,
  NO_PARTICIPANTS,
  type RemoteParticipant,
  sameRemoteParticipants,
} from './participants.js'
import {
  reconcileWith,
  useAwarenessSnapshot,
} from './use-awareness-snapshot.js'

const reconcileParticipants = reconcileWith<RemoteParticipant[]>(
  sameRemoteParticipants,
)

export function useRemoteParticipants(
  awareness: PresenceAwareness | null,
): RemoteParticipant[] {
  return useAwarenessSnapshot(
    awareness,
    NO_PARTICIPANTS,
    computeRemoteParticipants,
    reconcileParticipants,
  )
}
