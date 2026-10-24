import * as z from 'zod'

import { parseOncePerObject } from '#utils/parse-once.js'

import { viaName } from './awareness-user.js'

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

const boundedField = z.string().max(MAX_EDITING_TARGET_FIELD_LENGTH)

const editingTargetSchema = z.object({
  node: boundedField.min(1),
  path: boundedField.optional(),
  via: boundedField.transform(viaName).optional(),
}) satisfies z.ZodType<EditingTarget>

const boundedTargets = z.custom<unknown[]>(
  (value) => Array.isArray(value) && value.length <= MAX_EDITING_TARGETS,
  { abort: true },
)

const editingAwarenessStateSchema = z.object({
  doc: z.string().min(1),
  targets: boundedTargets.pipe(z.array(editingTargetSchema)),
}) satisfies z.ZodType<EditingAwarenessState>

function subsumeEditingTargets(targets: EditingTarget[]) {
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

/** Publishers apply this before writing: whole-node claims subsume field claims, and a target peers would reject is left out, since one hides every other claim of the client. */
export function normalizeEditingTargets(targets: EditingTarget[]) {
  return subsumeEditingTargets(
    targets.filter((target) => editingTargetSchema.safeParse(target).success),
  )
}

/** A peer's editing state with normalized targets, or null when it cannot be read. */
export const parseEditingAwareness = parseOncePerObject((value) => {
  const result = editingAwarenessStateSchema.safeParse(value)
  if (!result.success) return null
  const { doc, targets } = result.data
  return { doc, targets: subsumeEditingTargets(targets) }
})
