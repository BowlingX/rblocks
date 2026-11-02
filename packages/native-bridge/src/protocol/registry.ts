import * as z from 'zod'

interface SchemaMeta {
  id?: string
  description?: string
}

export const protocolRegistry = z.registry<SchemaMeta>()

export function named<T extends z.ZodType>(
  id: string,
  schema: T,
  description?: string,
): T {
  protocolRegistry.add(schema, description ? { id, description } : { id })
  return schema
}

/** A copy of `schema` with `description`; the shared original keeps its own. */
export function described<T extends z.ZodType>(
  schema: T,
  description: string,
): T {
  const copy = schema.clone() as T
  protocolRegistry.add(copy, { description })
  return copy
}

export function nameOnce(schema: z.ZodType, id: string) {
  const meta = protocolRegistry.get(schema)
  if (!meta?.id) protocolRegistry.add(schema, { ...meta, id })
}
