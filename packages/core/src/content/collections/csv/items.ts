import type * as z from 'zod'

import { uniq } from 'es-toolkit'

import type {
  CollectionData,
  CollectionFieldKey,
} from '#content/collections/types.js'
import type { CollectionSchema } from '#schema/collection.js'

import { itemReference } from '#fields/reference/helpers.js'
import { referenceTarget } from '#fields/reference/targets.js'
import { isRichTextField } from '#schema/field-meta.js'
import { getSchemaAtPath } from '#schema/schema-at-path.js'
import { getArrayElementSchema, unwrappedDef } from '#schema/unwrap.js'
import { setPath } from '#utils/set-path'

import { unescapeFormula } from './formula.js'

const TRUE = new Set(['true', '1', 'yes'])
const FALSE = new Set(['false', '0', 'no'])

export type CsvItemResult<C extends CollectionSchema> =
  | { row: number; item: CollectionData<C> }
  | { row: number; issues: z.core.$ZodIssue[] }

type Coerce = (cell: string) => unknown

function richtextDoc(text: string) {
  return {
    type: 'doc',
    content: text
      .split(/\r?\n/u)
      .map((line) =>
        line
          ? { type: 'paragraph', content: [{ type: 'text', text: line }] }
          : { type: 'paragraph' },
      ),
  }
}

const isJson = (cell: string) => /^\s*[[{]/u.test(cell)
const jsonOr =
  (fallback: Coerce): Coerce =>
  (cell) =>
    isJson(cell) ? JSON.parse(cell) : fallback(cell)
const asIs: Coerce = (cell) => cell

const COERCERS: Record<string, (schema: z.ZodType) => Coerce> = {
  number: () => (cell) => Number(cell.trim()),
  boolean: () => (cell) => {
    const value = cell.trim().toLowerCase()
    if (TRUE.has(value)) return true
    return FALSE.has(value) ? false : cell
  },
  array: (schema) => {
    const element = getArrayElementSchema(schema)
    const each = element ? coercerFor(element) : asIs
    return jsonOr((cell) => cell.split('|').map((part) => each(part.trim())))
  },
  object: () => jsonOr(asIs),
  union: () => jsonOr(asIs),
}

function coercerFor(schema: z.ZodType): Coerce {
  if (isRichTextField(schema)) return jsonOr(richtextDoc)
  const { type } = unwrappedDef(schema)
  const target = referenceTarget(schema)
  if (target !== undefined) {
    const collection = typeof target === 'string' ? target : target.name
    const toReference: Coerce = (id) => itemReference(collection, id.trim())
    const toReferences: Coerce = (cell) =>
      cell
        .split('|')
        .filter((id) => id.trim())
        .map((id) => toReference(id))
    return jsonOr(type === 'array' ? toReferences : toReference)
  }
  return COERCERS[type]?.(schema) ?? asIs
}

interface Column {
  key: string
  path: string[]
  schema: z.ZodType | null
  coerce: Coerce | null
}

function recordOf(columns: readonly Column[], cells: readonly string[]) {
  const record: Record<string, unknown> = {}
  columns.forEach(({ path, coerce }, column) => {
    const cell = unescapeFormula(cells[column] ?? '')
    if (!coerce || cell.trim() === '') return
    try {
      setPath(record, path, coerce(cell))
    } catch {
      setPath(record, path, cell)
    }
  })
  return record
}

/** Turns CSV rows under a header of field keys (`seo.slug` for nested) into validated items; empty cells take defaults, lists split on `|`, references take item ids, `$` columns are ignored. */
export function csvItems<C extends CollectionSchema>(
  collection: C,
  options: {
    onUnknownColumns?: (keys: string[]) => void
    /** Receives the top-level fields the header's known columns name. */
    onFields?: (fields: CollectionFieldKey<C>[]) => void
  } = {},
) {
  return async function* items(
    rows: AsyncIterable<string[]>,
  ): AsyncGenerator<CsvItemResult<C>> {
    let columns: Column[] | undefined
    let row = 0
    for await (const cells of rows) {
      if (!columns) {
        columns = cells.map((key) => {
          const path = key.trim().split('.')
          const schema = getSchemaAtPath(collection.fields, path)
          return { key, path, schema, coerce: schema && coercerFor(schema) }
        })
        const unknown = columns
          .filter((c) => !c.schema && !c.key.startsWith('$'))
          .map((c) => c.key)
        if (unknown.length > 0) options.onUnknownColumns?.(unknown)
        options.onFields?.(
          uniq(
            columns.filter((c) => c.schema).map((c) => c.path[0]!),
          ) as CollectionFieldKey<C>[],
        )
        continue
      }
      row += 1
      const parsed = collection.fields.safeParse(recordOf(columns, cells))
      yield parsed.success
        ? { row, item: parsed.data as CollectionData<C> }
        : { row, issues: parsed.error.issues }
    }
  }
}
