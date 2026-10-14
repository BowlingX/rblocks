import type * as z from 'zod'

const picked = new WeakMap<z.ZodObject, Map<string, z.ZodObject>>()

/** `schema` narrowed to the top-level `fields`, memoized per field list; all of it without `fields`. */
export function pickSchema(schema: z.ZodObject, fields?: readonly string[]) {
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
