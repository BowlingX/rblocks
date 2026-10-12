import type * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'

const picked = new WeakMap<z.ZodObject, Map<string, z.ZodObject>>()

/** The collection's schema with only `fields`, or all of it without; one instance per field list. */
export function pickFieldsSchema(
  collection: CollectionSchema,
  fields?: readonly string[],
) {
  const schema = collection.fields as z.ZodObject
  if (!fields) return schema
  const key = fields.join('\n')
  const bySchema = picked.get(schema) ?? new Map<string, z.ZodObject>()
  picked.set(schema, bySchema)
  const cached = bySchema.get(key)
  if (cached) return cached
  const narrowed = schema.pick(
    Object.fromEntries(fields.map((field) => [field, true])) as never,
  )
  bySchema.set(key, narrowed)
  return narrowed
}
