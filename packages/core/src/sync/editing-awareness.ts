export const EDITING_FIELD = 'editing'

export const EDITING_ROOT_DOC = 'root'

/** Awareness is peer-published, so the cap is enforced on read. */
export const MAX_EDITING_TARGETS = 16

/** Upper bound for a target's `node`, `path` and `via`; no legitimate value comes close, so longer ones are dropped unread. */
export const MAX_EDITING_TARGET_FIELD_LENGTH = 256

export interface EditingTarget {
  node: string
  /** Richtext field path within the node; absent claims the whole node. */
  path?: string
  /** Agent client holding this claim for the user; absent for the person's own edits. */
  via?: string
}

export interface EditingAwarenessState {
  doc: string
  targets: EditingTarget[]
}

export function editingTargetKey(target: EditingTarget) {
  return `${target.node}\u0000${target.path ?? ''}`
}

/** Whole-node claims subsume field claims; publisher and reader both apply this, the reader defensively. */
export function normalizeEditingTargets(targets: EditingTarget[]) {
  const wholeNodes = new Set<string>()
  for (const target of targets) {
    if (target.path === undefined) wholeNodes.add(target.node)
  }
  const seen = new Set<string>()
  const normalized: EditingTarget[] = []
  for (const target of targets) {
    if (normalized.length >= MAX_EDITING_TARGETS) break
    if (target.path !== undefined && wholeNodes.has(target.node)) continue
    const key = editingTargetKey(target)
    if (seen.has(key)) continue
    seen.add(key)
    normalized.push(target)
  }
  return normalized
}

function isBoundedString(value: unknown): value is string {
  return (
    typeof value === 'string' && value.length <= MAX_EDITING_TARGET_FIELD_LENGTH
  )
}

function isEditingTarget(value: unknown): value is EditingTarget {
  if (typeof value !== 'object' || value === null) return false
  const target = value as Record<string, unknown>
  if (!isBoundedString(target['node']) || target['node'].length === 0) {
    return false
  }
  if (target['path'] !== undefined && !isBoundedString(target['path'])) {
    return false
  }
  return target['via'] === undefined || isBoundedString(target['via'])
}

export function isEditingAwarenessState(
  value: unknown,
): value is EditingAwarenessState {
  if (typeof value !== 'object' || value === null) return false
  const state = value as Record<string, unknown>
  if (typeof state['doc'] !== 'string' || state['doc'].length === 0) {
    return false
  }
  return (
    Array.isArray(state['targets']) && state['targets'].every(isEditingTarget)
  )
}
