import type { AwarenessUser } from '#sync/awareness-user.js'

import { parseAwarenessUser } from '#sync/awareness-user.js'
import { ownClients } from '#sync/client-group.js'
import {
  editingTargetKey,
  type EditingTarget,
  parseEditingAwareness,
} from '#sync/editing-awareness.js'

import type {
  PresenceAwareness,
  PresenceAwarenessState,
} from '../pointer-presence.js'

import { readActorFields } from '../participants.js'

export interface RemoteEditingTarget {
  name: string
  color: string
  kind?: 'agent' | 'machine'
  via?: string
  node: string
  path?: string
  parallel: boolean
}

export const NO_EDITING_TARGETS: RemoteEditingTarget[] = []

/** Distinct markers read per awareness change across all peers; the overlay cannot usefully show more. */
export const MAX_REMOTE_EDITING_TARGETS = 128

/** A peer's claim on one node or field, shown as its actor: an agent claim on a person's awareness shows as the agent. */
export type EditingClaim = Omit<RemoteEditingTarget, 'parallel'>

interface GroupedTarget {
  clientId: number
  target: RemoteEditingTarget
}

function actorFieldsOf(user: AwarenessUser, { via }: EditingTarget) {
  if (!via || user.kind === 'machine') return readActorFields(user)
  return { kind: 'agent' as const, via }
}

function claimOf(user: AwarenessUser, target: EditingTarget): EditingClaim {
  return {
    name: user.name,
    color: user.color,
    ...actorFieldsOf(user, target),
    node: target.node,
    ...(target.path === undefined ? {} : { path: target.path }),
  }
}

/**
 * What a peer edits in `docKey`; none when its user or its editing state
 * cannot be read. `own` keeps only the claims agents hold through this client.
 */
export function readEditingClaims(
  state: PresenceAwarenessState,
  docKey: string,
  own = false,
): EditingClaim[] {
  const user = parseAwarenessUser(state.user)
  const editing = parseEditingAwareness(state.editing)
  if (!user || editing?.doc !== docKey) return []
  const targets = own
    ? editing.targets.filter((target) => target.via)
    : editing.targets
  return targets.map((target) => claimOf(user, target))
}

function mergeClaim(
  grouped: Map<string, GroupedTarget>,
  clientId: number,
  claim: EditingClaim,
) {
  const key = editingTargetKey(claim)
  const existing = grouped.get(key)
  if (!existing) {
    if (grouped.size < MAX_REMOTE_EDITING_TARGETS) {
      grouped.set(key, { clientId, target: { ...claim, parallel: false } })
    }
    return
  }
  existing.target.parallel = true
  if (clientId < existing.clientId) {
    existing.clientId = clientId
    existing.target = { ...claim, parallel: true }
  }
}

export function computeRemoteEditingTargets(
  awareness: PresenceAwareness,
  docKey: string,
) {
  const grouped = new Map<string, GroupedTarget>()
  const isOwn = ownClients(awareness)
  for (const [clientId, state] of awareness.getStates()) {
    const own = isOwn(clientId, state)
    for (const claim of readEditingClaims(state, docKey, own)) {
      mergeClaim(grouped, clientId, claim)
    }
  }
  if (grouped.size === 0) return NO_EDITING_TARGETS
  return [...grouped.values()]
    .map((entry) => entry.target)
    .toSorted(
      (a, b) =>
        a.node.localeCompare(b.node) ||
        (a.path ?? '').localeCompare(b.path ?? ''),
    )
}
