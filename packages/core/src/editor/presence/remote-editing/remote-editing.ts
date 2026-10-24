import type { AwarenessUser } from '#sync/awareness-user.js'

import { parseAwarenessUser, viaName } from '#sync/awareness-user.js'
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

/** Distinct markers read per awareness change across all peers; the overlay cannot usefully show more. */
export const MAX_REMOTE_EDITING_TARGETS = 128

interface GroupedTarget {
  clientId: number
  target: RemoteEditingTarget
}

interface ClientClaims {
  user: AwarenessUser
  targets: EditingTarget[]
}

function actorFieldsOf(user: AwarenessUser, target: EditingTarget) {
  const via = target.via === undefined ? undefined : viaName(target.via)
  if (!via || user.kind === 'machine') return readActorFields(user)
  return { kind: 'agent' as const, via }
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
    if (grouped.size < MAX_REMOTE_EDITING_TARGETS) {
      grouped.set(key, { clientId, target: targetOf(user, target, false) })
    }
    return
  }
  existing.target.parallel = true
  if (clientId < existing.clientId) {
    existing.clientId = clientId
    existing.target = targetOf(user, target, true)
  }
}

function readClientClaims(
  state: PresenceAwarenessState,
  docKey: string,
  own: boolean,
): ClientClaims | null {
  const user = parseAwarenessUser(state.user)
  if (!user) return null
  const { editing } = state
  if (!isEditingAwarenessState(editing) || editing.doc !== docKey) return null
  const targets = normalizeEditingTargets(editing.targets)
  return {
    user,
    targets: own ? targets.filter((target) => target.via) : targets,
  }
}

function mergeClientClaims(
  grouped: Map<string, GroupedTarget>,
  clientId: number,
  { user, targets }: ClientClaims,
) {
  for (const target of targets) {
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
    const claims = readClientClaims(
      state,
      docKey,
      clientId === awareness.clientID,
    )
    if (claims) mergeClientClaims(grouped, clientId, claims)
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
