import type * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'
import type { CMSFieldMetaWithControl } from '#schema/types.js'

import { getFieldMeta, walkZodWrappers } from '#schema/schema-utils.js'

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

/** What deleting a referenced item does to a field built with `reference`: `remove`, or undefined to keep the reference. */
export function referenceOnDelete(field: z.ZodType) {
  return walkZodWrappers(field, (current) => {
    const meta = getFieldMeta(current) as CMSFieldMetaWithControl | undefined
    return (meta?.control?.options as { onDelete?: 'remove' } | undefined)
      ?.onDelete
  }).result
}

/** The collection a top-level reference field of `collection` points at, the collection itself when the field names it; undefined for other fields. */
export function referenceFieldTarget(
  collection: CollectionSchema,
  field: string,
) {
  const schema = collection.fields.shape[field] as z.ZodType | undefined
  const target = schema && referenceTarget(schema)
  if (typeof target !== 'string') return target
  return target === collection.name ? collection : undefined
}

/** The top-level reference fields of a collection whose references go when their item is deleted, with the collection each points at. */
export function collectionDeleteRules(collection: CollectionSchema) {
  return Object.entries(collection.fields.shape).flatMap(([field, schema]) => {
    const target = referenceFieldTarget(collection, field)
    return target && referenceOnDelete(schema as z.ZodType) === 'remove'
      ? [{ field, target: target.name }]
      : []
  })
}
