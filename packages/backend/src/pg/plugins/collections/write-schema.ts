import type { PgClient } from 'postgraphile/@dataplan/pg'

import * as z from 'zod'

const schemas = new Map<
  string,
  {
    hash: string
    schema: z.ZodType
    /** The top-level fields the schema defines. */
    fields: ReadonlySet<string>
  }
>()

/** The synced zod schema items of collection `collection` (or of item `itemId`'s) are written with, its unique keys and tree fields; null without `content_write`. */
export async function writeSchema(
  client: PgClient,
  target: { collection?: string | null; itemId?: string | null },
) {
  const { rows } = await client.query<{
    name: string
    hash: string
    data_schema: z.core.JSONSchema.JSONSchema
    unique_keys: string[]
    parent_field: string | null
    slug_field: string | null
  }>({
    text: 'select name, hash, data_schema, unique_keys, parent_field, slug_field from app_private.collection_write_schema($1, $2)',
    values: [target.collection ?? null, target.itemId ?? null],
  })
  const found = rows[0]
  if (!found) return null
  let entry = schemas.get(found.name)
  if (entry?.hash !== found.hash) {
    entry = {
      hash: found.hash,
      schema: z.fromJSONSchema(found.data_schema),
      fields: new Set(Object.keys(found.data_schema.properties ?? {})),
    }
    schemas.set(found.name, entry)
  }
  return {
    ...entry,
    uniqueKeys: found.unique_keys,
    parentField: found.parent_field,
    slugField: found.slug_field,
  }
}
