import type * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'

import { walkZodWrappers } from '#schema/schema-utils.js'

const targets = new WeakMap<z.ZodType, CollectionSchema | string>()

export function registerReferenceTarget(
  field: z.ZodType,
  target: CollectionSchema | string,
) {
  targets.set(field, target)
}

/** What a field built with `reference` points at: the collection, or its name when the field names it; undefined for other fields. */
export function referenceTarget(field: z.ZodType) {
  return walkZodWrappers(field, (current) => targets.get(current)).result
}
