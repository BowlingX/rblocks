import type { CollectionSchema } from '@rblocks/core/schema'

import { expandPaths } from '@rblocks/core/content'
import { pick } from 'es-toolkit'

import { ToolError } from '#tools/result.js'

export const quoted = (names: readonly string[]) =>
  names.map((name) => `"${name}"`).join(', ')

/** Refuses unknown `fields` and `expand` paths with what the collection offers instead. */
export function checkReads(
  schema: CollectionSchema,
  args: { fields?: readonly string[]; expand?: readonly string[] },
) {
  const { shape } = schema.fields
  const unknown = (args.fields ?? []).filter(
    (field) => !Object.hasOwn(shape, field),
  )
  if (unknown.length > 0) {
    throw new ToolError(
      `Collection "${schema.name}" has no field ${quoted(unknown)}; its fields are ${quoted(Object.keys(shape))}.`,
    )
  }
  try {
    if (args.expand) expandPaths(schema, args.expand)
  } catch (error) {
    throw new ToolError(error instanceof Error ? error.message : String(error))
  }
}

/** `item` with only the top-level `fields` of its data. */
export const withFields = <T extends { data: Record<string, unknown> }>(
  item: T,
  fields: readonly string[] | undefined,
) => (fields ? { ...item, data: pick(item.data, fields) } : item)
