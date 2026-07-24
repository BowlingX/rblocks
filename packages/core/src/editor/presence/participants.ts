import { isAwarenessUser, type PresenceAwareness } from './pointer-presence.js'

export interface RemoteParticipant {
  clientId: number
  name: string
  color: string
}

export const NO_PARTICIPANTS: RemoteParticipant[] = []

export function computeRemoteParticipants(
  awareness: PresenceAwareness,
): RemoteParticipant[] {
  const byIdentity = new Map<string, RemoteParticipant>()
  for (const [clientId, state] of awareness.getStates()) {
    if (clientId === awareness.clientID) continue
    const { user } = state
    if (!isAwarenessUser(user)) continue
    const identity = `${user.name}\u0000${user.color}`
    const existing = byIdentity.get(identity)
    if (!existing || clientId < existing.clientId) {
      byIdentity.set(identity, {
        clientId,
        name: user.name,
        color: user.color,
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
      participant.color === other.color
    )
  })
}
