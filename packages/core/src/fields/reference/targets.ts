import type * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'
import type { CMSFieldMetaWithControl } from '#schema/types.js'

import { getFieldMeta } from '#schema/field-meta.js'
import { collectFieldPaths } from '#schema/field-paths.js'
import { schemaSideStore, walkZodWrappers } from '#schema/unwrap.js'

const targets = schemaSideStore<CollectionSchema | string>()

export const registerReferenceTarget = targets.set
export const referenceTarget = targets.get

export function referenceOnDelete(field: z.ZodType) {
  return walkZodWrappers(field, (current) => {
    const meta = getFieldMeta(current) as CMSFieldMetaWithControl | undefined
    return (meta?.control?.options as { onDelete?: 'remove' } | undefined)
      ?.onDelete
  }).result
}

export interface ReferenceKey {
  segments: string[]
  target: CollectionSchema | string
}

const referenceKeyCache = new WeakMap<
  z.ZodType,
  ReadonlyMap<string, ReferenceKey | null>
>()

export function referenceKeys(schema: z.ZodType) {
  const cached = referenceKeyCache.get(schema)
  if (cached) return cached
  const keys = new Map<string, ReferenceKey | null>()
  const found = collectFieldPaths(schema, (visit) => {
    const target = referenceTarget(visit.schema)
    return target === undefined ? null : { path: visit.path, target }
  })
  for (const { path, target } of found) {
    const segments = path.filter((segment) => segment !== '*')
    const key = segments.join('.')
    const known = keys.get(key)
    keys.set(
      key,
      known === undefined || known?.target === target
        ? { segments, target }
        : null,
    )
  }
  referenceKeyCache.set(schema, keys)
  return keys
}

/** The keys among `keys` whose references point at items of a tree collection. */
export const treeKeysOf = (schema: z.ZodType, keys: readonly string[]) =>
  keys.filter((key) => {
    const target = referenceKeys(schema).get(key)?.target
    return typeof target === 'object' && target.parentField !== undefined
  })

/** Resolves a self-reference by name; undefined for other keys. */
export function referenceFieldTarget(
  collection: CollectionSchema,
  field: string,
) {
  const target = referenceKeys(collection.fields).get(field)?.target
  if (typeof target !== 'string') return target
  return target === collection.name ? collection : undefined
}

/** The `onDelete: 'remove'` reference fields of a collection with their targets. */
export function collectionDeleteRules(collection: CollectionSchema) {
  return Object.entries(collection.fields.shape).flatMap(([field, schema]) => {
    const target = referenceFieldTarget(collection, field)
    return target && referenceOnDelete(schema as z.ZodType) === 'remove'
      ? [{ field, target: target.name }]
      : []
  })
}
