import * as z from 'zod'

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

const withinFieldLength = (value: string | undefined) =>
  value === undefined || value.length <= MAX_EDITING_TARGET_FIELD_LENGTH

const isPublishable = ({ node, path, via }: EditingTarget) =>
  [node, path, via].every((value) => withinFieldLength(value))

/**
 * Whole-node claims subsume field claims, and a target with a field over the length limit is left out,
 * since peers reject a state carrying one; publisher and reader both apply this, the reader defensively.
 */
export function normalizeEditingTargets(targets: EditingTarget[]) {
  const publishable = targets.filter((target) => isPublishable(target))
  const wholeNodes = new Set<string>()
  for (const target of publishable) {
    if (target.path === undefined) wholeNodes.add(target.node)
  }
  const seen = new Set<string>()
  const normalized: EditingTarget[] = []
  for (const target of publishable) {
    if (normalized.length >= MAX_EDITING_TARGETS) break
    if (target.path !== undefined && wholeNodes.has(target.node)) continue
    const key = editingTargetKey(target)
    if (seen.has(key)) continue
    seen.add(key)
    normalized.push(target)
  }
  return normalized
}

const boundedField = z.string().max(MAX_EDITING_TARGET_FIELD_LENGTH)

const editingTargetSchema = z.object({
  node: boundedField.min(1),
  path: boundedField.optional(),
  via: boundedField.optional(),
}) satisfies z.ZodType<EditingTarget>

const boundedTargets = z.custom<unknown[]>(
  (value) => Array.isArray(value) && value.length <= MAX_EDITING_TARGETS,
  { abort: true },
)

const editingAwarenessStateSchema = z.object({
  doc: z.string().min(1),
  targets: boundedTargets.pipe(z.array(editingTargetSchema)),
}) satisfies z.ZodType<EditingAwarenessState>

export function isEditingAwarenessState(
  value: unknown,
): value is EditingAwarenessState {
  return editingAwarenessStateSchema.safeParse(value).success
}
