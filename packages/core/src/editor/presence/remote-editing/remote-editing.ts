import type { AwarenessUser } from '#sync/awareness-user.js'

import { MAX_VIA_LENGTH, isAwarenessUser } from '#sync/awareness-user.js'
import {
  editingTargetKey,
  type EditingTarget,
  isEditingAwarenessState,
  normalizeEditingTargets,
} from '#sync/editing-awareness.js'

import type { PresenceAwareness } from '../pointer-presence.js'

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

export function computeRemoteEditingTargets(
  awareness: PresenceAwareness,
  docKey: string,
) {
  const grouped = new Map<string, GroupedTarget>()
  for (const [clientId, state] of awareness.getStates()) {
    const own = clientId === awareness.clientID
    const { user, editing } = state
    if (!isAwarenessUser(user)) continue
    if (!isEditingAwarenessState(editing)) continue
    if (editing.doc !== docKey) continue

    for (const target of normalizeEditingTargets(editing.targets)) {
      if (own && !target.via) continue
      mergeClientTarget(grouped, clientId, user, target)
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
