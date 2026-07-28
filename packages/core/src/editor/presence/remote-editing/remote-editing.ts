import type { AwarenessUser } from '#sync/awareness-user.js'

import {
  editingTargetKey,
  type EditingTarget,
  isEditingAwarenessState,
  normalizeEditingTargets,
} from '#sync/editing-awareness.js'

import { readAgentFields } from '../participants.js'
import { isAwarenessUser, type PresenceAwareness } from '../pointer-presence.js'

export interface RemoteEditingTarget {
  name: string
  color: string
  kind?: 'agent'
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

function targetOf(
  user: AwarenessUser,
  target: EditingTarget,
  parallel: boolean,
): RemoteEditingTarget {
  return {
    name: user.name,
    color: user.color,
    ...readAgentFields(user),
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
): RemoteEditingTarget[] {
  const grouped = new Map<string, GroupedTarget>()
  for (const [clientId, state] of awareness.getStates()) {
    if (clientId === awareness.clientID) continue
    const { user, editing } = state
    if (!isAwarenessUser(user)) continue
    if (!isEditingAwarenessState(editing)) continue
    if (editing.doc !== docKey) continue

    for (const target of normalizeEditingTargets(editing.targets)) {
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
