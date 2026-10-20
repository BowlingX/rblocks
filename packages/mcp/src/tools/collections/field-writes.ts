import type { CollectionSchema } from '@rblocks/core/schema'

import * as z from 'zod'

import type {
  FieldResolutions,
  FieldResolver,
} from '#edit/field-resolutions.js'
import type { CollectionDescriptor } from '#registry/collections.js'

import { resolvedBagProblems } from '#edit/bag-checks.js'
import { resolveFieldWrites } from '#edit/field-resolutions.js'
import { issueLines } from '#edit/issue-lines.js'
import { patchProblems, unrefusedIssues } from '#edit/undeclared-keys.js'
import { problemSummary } from '#tools/edit-core.js'
import { ToolError } from '#tools/result.js'

export interface CollectionTarget {
  descriptor: CollectionDescriptor
  schema: CollectionSchema
}

type Bag = Record<string, unknown>

const fieldOf = (schema: CollectionSchema, key: string) =>
  Object.hasOwn(schema.fields.shape, key)
    ? (schema.fields.shape[key] as z.ZodType)
    : undefined

function pathProblems(bag: Bag, schema: CollectionSchema) {
  return Object.keys(bag).flatMap((key) => {
    const head = key.split('.')[0]!
    return head !== key && fieldOf(schema, head)
      ? [
          `"${key}" is a path; items take whole top-level fields, so write all of "${head}"`,
        ]
      : []
  })
}

/**
 * A JSON null clears a field: stored where the field takes null, else an own undefined, which
 * removes it. Returns the cleared keys the schema requires.
 */
function clearNulls(bag: Bag, schema: CollectionSchema) {
  const required: string[] = []
  for (const [key, value] of Object.entries(bag)) {
    const field = fieldOf(schema, key)
    if (value !== null || !field || field.safeParse(null).success) continue
    bag[key] = undefined
    if (!field.safeParse(bag[key]).success) required.push(key)
  }
  return required
}

function itemWriteProblems(
  bag: Bag,
  { descriptor, schema }: CollectionTarget,
  resolutions: FieldResolutions,
  { whole }: { whole: boolean },
) {
  const paths = pathProblems(bag, schema)
  if (paths.length > 0) return paths
  const resolved = resolvedBagProblems(bag, descriptor, resolutions)
  const required = clearNulls(bag, schema)
  const refused = [...resolved.refused, ...required]
  const keys = patchProblems(
    bag,
    (key) => fieldOf(schema, key),
    (path) =>
      `"${path}" is not a field of collection "${schema.name}"; describe_collections lists its fields`,
    refused,
  )
  const messages = [
    ...required.map((key) => `"${key}" is required; null would remove it`),
    ...resolved.messages,
    ...keys.messages,
  ]
  if (!whole) return messages
  const parsed = schema.fields.safeParse(bag)
  if (parsed.success) return messages
  return [
    ...messages,
    ...issueLines(unrefusedIssues(parsed.error.issues, Object.keys(bag))),
  ]
}

interface CheckOptions {
  /** Whole items parse as a whole; a patch merges into the stored item, which the backend validates. */
  whole: boolean
  /** Names the item a problem belongs to, for several items. */
  label?: (index: number) => string
  /** Problems of the item at `index` found beside the field checks, refused together with them. */
  problemsOf?: (index: number) => readonly string[]
}

/** Resolves the references of every item in place, refusing them all with every problem found. */
export async function checkItemWrites(
  ctx: FieldResolver,
  target: CollectionTarget,
  bags: readonly Bag[],
  { whole, label, problemsOf }: CheckOptions,
) {
  const resolutions = await resolveFieldWrites(
    ctx,
    bags.map((bag) => ({ bag, descriptor: target.descriptor })),
    bags.flatMap((bag) => Object.values(bag)),
  )
  const problems = bags.flatMap((bag, index) =>
    [
      ...itemWriteProblems(bag, target, resolutions, { whole }),
      ...(problemsOf?.(index) ?? []),
    ].map((message) => (label ? `${label(index)}: ${message}` : message)),
  )
  if (problems.length > 0) throw new ToolError(problemSummary(problems))
}
