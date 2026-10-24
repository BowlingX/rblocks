import type { AwarenessUser } from '#sync/awareness-user.js'

import { MAX_VIA_LENGTH, isAwarenessUser } from '#sync/awareness-user.js'
import { isUuid } from '#utils/uuid'

import type { PresenceAwareness } from './pointer-presence.js'

export interface RemoteParticipant {
  clientId: number
  name: string
  color: string
  kind?: 'agent' | 'machine'
  via?: string
  image?: string
}

type ActorFields = Pick<RemoteParticipant, 'kind' | 'via'>

export const NO_PARTICIPANTS: RemoteParticipant[] = []

/** A machine client is its own actor, so a `via` it sends is dropped. */
export function readActorFields(user: AwarenessUser): ActorFields {
  if (user.kind === 'machine') return { kind: 'machine' }
  if (user.kind !== 'agent') return {}
  const via = typeof user.via === 'string' ? user.via.trim() : ''
  return {
    kind: 'agent',
    ...(via ? { via: via.slice(0, MAX_VIA_LENGTH) } : {}),
  }
}

function readImage(avatar: unknown, avatarBase: string | null) {
  return avatarBase && isUuid(avatar) ? { image: `${avatarBase}${avatar}` } : {}
}

export function participantKey(
  user: Pick<AwarenessUser, 'name' | 'color' | 'kind' | 'via'>,
) {
  return [user.name, user.color, user.kind, user.via].join('\u0000')
}

export function computeRemoteParticipants(
  awareness: PresenceAwareness,
  avatarBase: string | null = null,
) {
  const byIdentity = new Map<string, RemoteParticipant>()
  for (const [clientId, state] of awareness.getStates()) {
    if (clientId === awareness.clientID) continue
    const { user } = state
    if (!isAwarenessUser(user)) continue
    const actor = readActorFields(user)
    const identity = participantKey({
      name: user.name,
      color: user.color,
      ...actor,
    })
    const existing = byIdentity.get(identity)
    if (!existing || clientId < existing.clientId) {
      byIdentity.set(identity, {
        clientId,
        name: user.name,
        color: user.color,
        ...actor,
        ...readImage(user.avatar, avatarBase),
      })
    }
  }
  if (byIdentity.size === 0) return NO_PARTICIPANTS
  return [...byIdentity.values()].toSorted((a, b) => a.clientId - b.clientId)
}
