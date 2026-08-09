import type { AwarenessUser } from '#sync/awareness-user.js'

import { MAX_VIA_LENGTH } from '#sync/awareness-user.js'

import { isAwarenessUser, type PresenceAwareness } from './pointer-presence.js'

export interface RemoteParticipant {
  clientId: number
  name: string
  color: string
  kind?: 'agent'
  via?: string
}

export const NO_PARTICIPANTS: RemoteParticipant[] = []

export function readAgentFields(
  user: AwarenessUser,
): Pick<RemoteParticipant, 'kind' | 'via'> {
  if (user.kind !== 'agent') return {}
  const via = typeof user.via === 'string' ? user.via.trim() : ''
  return {
    kind: 'agent',
    ...(via ? { via: via.slice(0, MAX_VIA_LENGTH) } : {}),
  }
}

export function participantKey(
  user: Pick<AwarenessUser, 'name' | 'color' | 'kind' | 'via'>,
): string {
  return [user.name, user.color, user.kind, user.via].join('\u0000')
}

export function computeRemoteParticipants(
  awareness: PresenceAwareness,
): RemoteParticipant[] {
  const byIdentity = new Map<string, RemoteParticipant>()
  for (const [clientId, state] of awareness.getStates()) {
    if (clientId === awareness.clientID) continue
    const { user } = state
    if (!isAwarenessUser(user)) continue
    const agent = readAgentFields(user)
    const identity = participantKey({
      name: user.name,
      color: user.color,
      ...agent,
    })
    const existing = byIdentity.get(identity)
    if (!existing || clientId < existing.clientId) {
      byIdentity.set(identity, {
        clientId,
        name: user.name,
        color: user.color,
        ...agent,
      })
    }
  }
  if (byIdentity.size === 0) return NO_PARTICIPANTS
  return [...byIdentity.values()].toSorted((a, b) => a.clientId - b.clientId)
}

export function sameRemoteParticipants(
  a: RemoteParticipant[],
  b: RemoteParticipant[],
) {
  if (a === b) return true
  if (a.length !== b.length) return false
  return a.every((participant, i) => {
    const other = b[i]!
    return (
      participant.clientId === other.clientId &&
      participant.name === other.name &&
      participant.color === other.color &&
      participant.kind === other.kind &&
      participant.via === other.via
    )
  })
}
