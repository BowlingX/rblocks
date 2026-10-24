import type { AwarenessUser } from '#sync/awareness-user.js'

import { MAX_VIA_LENGTH, parseAwarenessUser } from '#sync/awareness-user.js'
import {
  editingTargetKey,
  type EditingTarget,
  isEditingAwarenessState,
  normalizeEditingTargets,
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

/** Distinct markers read per awareness change across all peers; the overlay cannot usefully show more and the nesting check is quadratic in them. */
export const MAX_REMOTE_EDITING_TARGETS = 128

interface GroupedTarget {
  clientId: number
  target: RemoteEditingTarget
}

function actorFieldsOf(user: AwarenessUser, target: EditingTarget) {
  if (!target.via || user.kind === 'machine') return readActorFields(user)
  return { kind: 'agent' as const, via: target.via.slice(0, MAX_VIA_LENGTH) }
}

function targetOf(
  user: AwarenessUser,
  target: EditingTarget,
  parallel: boolean,
) {
  return {
    name: user.name,
    color: user.color,
    ...actorFieldsOf(user, target),
    node: target.node,
    ...(target.path === undefined ? {} : { path: target.path }),
    parallel,
  }
}

function mergeClientTarget(
  grouped: Map<string, GroupedTarget>,
  clientId: number,
  user: AwarenessUser,
  target: EditingTarget,
) {
  const key = editingTargetKey(target)
  const existing = grouped.get(key)
  if (!existing) {
    grouped.set(key, { clientId, target: targetOf(user, target, false) })
    return
  }
  existing.target.parallel = true
  if (clientId < existing.clientId) {
    existing.clientId = clientId
    existing.target = targetOf(user, target, true)
  }
}

function readClientClaims(state: PresenceAwarenessState, docKey: string) {
  const user = parseAwarenessUser(state.user)
  if (!user) return null
  const { editing } = state
  if (!isEditingAwarenessState(editing) || editing.doc !== docKey) return null
  return { user, targets: normalizeEditingTargets(editing.targets) }
}

function mergeClientClaims(
  grouped: Map<string, GroupedTarget>,
  clientId: number,
  own: boolean,
  { user, targets }: NonNullable<ReturnType<typeof readClientClaims>>,
) {
  for (const target of targets) {
    if (grouped.size >= MAX_REMOTE_EDITING_TARGETS) return
    if (own && !target.via) continue
    mergeClientTarget(grouped, clientId, user, target)
  }
}

export function computeRemoteEditingTargets(
  awareness: PresenceAwareness,
  docKey: string,
) {
  const grouped = new Map<string, GroupedTarget>()
  for (const [clientId, state] of awareness.getStates()) {
    if (grouped.size >= MAX_REMOTE_EDITING_TARGETS) break
    const claims = readClientClaims(state, docKey)
    if (!claims) continue
    mergeClientClaims(
      grouped,
      clientId,
      clientId === awareness.clientID,
      claims,
    )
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
