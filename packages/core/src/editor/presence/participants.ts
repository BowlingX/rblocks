import type { AwarenessUser } from '#sync/awareness-user.js'

import { type PresenceAwareness, remoteUserStates } from './pointer-presence.js'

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
  return { kind: 'agent', ...(user.via ? { via: user.via } : {}) }
}

/** The picture URL of a peer's avatar id under `avatarBase`; null without either. */
export function avatarUrl(
  avatar: string | undefined,
  avatarBase: string | null,
) {
  return avatarBase && avatar ? `${avatarBase}${avatar}` : null
}

function readImage(avatar: string | undefined, avatarBase: string | null) {
  const image = avatarUrl(avatar, avatarBase)
  return image ? { image } : {}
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
  for (const { clientId, user } of remoteUserStates(awareness)) {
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
