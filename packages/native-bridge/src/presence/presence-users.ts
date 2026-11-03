import type { AwarenessUser } from '@rblocks/core/sync/awareness'

import {
  avatarUrl,
  readActorFields,
} from '@rblocks/core/internal/editor/presence/participants.js'
import {
  type PresenceAwareness,
  type PresenceAwarenessState,
  remoteUserStates,
} from '@rblocks/core/internal/editor/presence/pointer-presence.js'
import {
  type EditingClaim,
  readEditingClaims,
} from '@rblocks/core/internal/editor/presence/remote-editing/remote-editing.js'

import type { PresenceUser } from '#protocol'

interface RemoteUserState {
  clientId: number
  state: PresenceAwarenessState
  user: AwarenessUser
}

function editingEntry(claim: EditingClaim) {
  return {
    nodeId: claim.node,
    fieldPath: claim.path || null,
    ...readActorFields(claim),
  }
}

function presenceUser(
  { clientId, state, user }: RemoteUserState,
  docKey: string,
  avatarBase: string | null,
): PresenceUser {
  return Object.assign(
    {
      clientId,
      name: user.name,
      color: user.color,
      avatarUrl: avatarUrl(user.avatar, avatarBase),
    },
    readActorFields(user),
    {
      editing: readEditingClaims(state, docKey).map((claim) =>
        editingEntry(claim),
      ),
    },
  )
}

/** The other users in the room and what they edit in `docKey`, by client id; `avatarBase` prefixes their picture ids. */
export function presenceUsers(
  awareness: PresenceAwareness,
  docKey: string,
  avatarBase: string | null,
): PresenceUser[] {
  return [...remoteUserStates(awareness)]
    .map((remote) => presenceUser(remote, docKey, avatarBase))
    .toSorted((a, b) => a.clientId - b.clientId)
}
