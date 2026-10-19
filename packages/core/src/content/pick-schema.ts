import { pick } from 'es-toolkit'
import * as z from 'zod'

const picked = new WeakMap<z.ZodObject, Map<string, z.ZodObject>>()

const patches = new WeakMap<z.ZodObject, z.ZodObject>()

/** `schema` narrowed to the top-level `fields`, memoized; all of it without `fields`. */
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

function patchSchema(schema: z.ZodObject) {
  const cached = patches.get(schema)
  if (cached) return cached
  const patch = z.strictObject(schema.shape).partial()
  patches.set(schema, patch)
  return patch
}

/** Validates the top-level fields `input` names; an own `undefined` names a field to remove. Object refinements do not run. */
export function parsePatch(schema: z.ZodObject, input: object) {
  const kept = Object.entries(input).flatMap(([key, value]) =>
    value === undefined ? [] : [key],
  )
  return {
    data: pick(patchSchema(schema).parse(input), kept),
    fields: Object.keys(input),
  }
}
