import type { AwarenessUser } from '@rblocks/core/sync/awareness'

import { readActorFields } from '@rblocks/core/internal/editor/presence/participants.js'
import {
  type PresenceAwareness,
  remoteUserStates,
} from '@rblocks/core/internal/editor/presence/pointer-presence.js'
import { parseEditingAwareness } from '@rblocks/core/internal/sync/editing-awareness.js'

import type { PresenceUser } from '#protocol'

export const NO_USERS: PresenceUser[] = []

function editingIn(value: unknown, docKey: string) {
  const editing = parseEditingAwareness(value)
  if (editing?.doc !== docKey) return []
  return editing.targets.map(({ node, path }) => ({
    nodeId: node,
    fieldPath: path || null,
  }))
}

function avatarUrl({ avatar }: AwarenessUser, avatarBase: string | null) {
  return avatarBase && avatar ? `${avatarBase}${avatar}` : null
}

/** The other users in the room and what they edit in `docKey`, by client id; `avatarBase` prefixes their picture ids. */
export function presenceUsers(
  awareness: PresenceAwareness,
  docKey: string,
  avatarBase: string | null,
): PresenceUser[] {
  const users: PresenceUser[] = []
  for (const { clientId, state, user } of remoteUserStates(awareness)) {
    users.push({
      clientId,
      name: user.name,
      color: user.color,
      avatarUrl: avatarUrl(user, avatarBase),
      ...readActorFields(user),
      editing: editingIn(state.editing, docKey),
    })
  }
  if (users.length === 0) return NO_USERS
  return users.toSorted((a, b) => a.clientId - b.clientId)
}
