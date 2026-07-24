'use client'

import type { PresenceAwareness } from './pointer-presence.js'

import {
  computeRemoteParticipants,
  NO_PARTICIPANTS,
  type RemoteParticipant,
  sameRemoteParticipants,
} from './participants.js'
import { useAwarenessSnapshot } from './use-awareness-snapshot.js'

export function useRemoteParticipants(
  awareness: PresenceAwareness | null,
): RemoteParticipant[] {
  return useAwarenessSnapshot(
    awareness,
    NO_PARTICIPANTS,
    computeRemoteParticipants,
    sameRemoteParticipants,
  )
}
