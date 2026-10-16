import { escapeRegExp } from 'es-toolkit'
import * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'

import {
  getArrayElementSchema,
  getSchemaAtPath,
  isRichTextField,
  unwrapZodSchema,
  unwrappedDef,
} from '#schema/schema-utils.js'
import { setPath } from '#utils/set-path'

import type { CollectionClient } from './client.js'
import type {
  CollectionData,
  CollectionInput,
  CollectionItem,
} from './types.js'

const DELIMITERS = [',', ';', '\t'] as const
const TRUE = new Set(['true', '1', 'yes'])
const FALSE = new Set(['false', '0', 'no'])
const SYSTEM_COLUMNS = ['$id', '$createdAt', '$updatedAt'] as const

export type CsvDelimiter = (typeof DELIMITERS)[number]

export type CsvSource =
  | AsyncIterable<string | Uint8Array>
  | ReadableStream<string | Uint8Array>

export type CsvItemResult<C extends CollectionSchema> =
  | { row: number; item: CollectionData<C> }
  | { row: number; issues: z.core.$ZodIssue[] }

export interface CsvRowError {
  /** Data row, counting from 1 below the header. */
  row: number
  issues: z.core.$ZodIssue[]
}

async function* chunksOf(source: CsvSource) {
  if (!('getReader' in source)) {
    yield* source
    return
  }
  const reader = source.getReader()
  try {
    for (;;) {
      // oxlint-disable-next-line no-await-in-loop
      const { done, value } = await reader.read()
      if (done) return
      yield value
    }
  } finally {
    reader.releaseLock()
  }
}

function detectDelimiter(text: string): CsvDelimiter {
  const header = text.slice(0, text.search(/\r?\n|$/u))
  const counts = DELIMITERS.map((d) => header.split(d).length)
  return DELIMITERS[counts.indexOf(Math.max(...counts))] ?? ','
}

function recordBoundaries() {
  let quoted = false
  let scanned = 0
  return {
    end(text: string) {
      let end = -1
      for (; scanned < text.length; scanned++) {
        if (text[scanned] === '"') quoted = !quoted
        else if (text[scanned] === '\n' && !quoted) end = scanned
      }
      return end
    },
    consumed(length: number) {
      scanned -= length
    },
  }
}

function cellPattern(delimiter: CsvDelimiter) {
  const d = escapeRegExp(delimiter)
  return new RegExp(
    `(?:"((?:[^"]|"")*)"|([^"${d}\\r\\n]*))(${d}|\\r?\\n|$)`,
    'gu',
  )
}

function* recordsOf(text: string, delimiter: CsvDelimiter) {
  let row: string[] = []
  for (const [, quoted, plain = '', end] of text.matchAll(
    cellPattern(delimiter),
  )) {
    row.push(quoted === undefined ? plain : quoted.replaceAll('""', '"'))
    if (end === delimiter) continue
    if (row.some((cell) => cell !== '')) yield row
    row = []
    if (!end) return
  }
}

/** Splits streamed RFC 4180 CSV into rows of cells, buffering only the unfinished record. */
export function csvRows(options: { delimiter?: CsvDelimiter } = {}) {
  return async function* rows(source: CsvSource) {
    const decoder = new TextDecoder()
    const boundaries = recordBoundaries()
    let delimiter = options.delimiter
    let buffer = ''
    for await (const chunk of chunksOf(source)) {
      buffer +=
        typeof chunk === 'string'
          ? chunk
          : decoder.decode(chunk, { stream: true })
      const end = boundaries.end(buffer)
      if (end < 0) continue
      delimiter ??= detectDelimiter(buffer)
      yield* recordsOf(buffer.slice(0, end + 1), delimiter)
      buffer = buffer.slice(end + 1)
      boundaries.consumed(end + 1)
    }
    buffer += decoder.decode()
    yield* recordsOf(buffer, delimiter ?? detectDelimiter(buffer))
  }
}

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
  return COERCERS[unwrappedDef(schema).type]?.(schema) ?? asIs
}

interface Column {
  key: string
  path: string[]
  schema: z.ZodType | null
}

const FORMULA_START = /^'*\s*[=+\-@\t\r]/u

/** Spreadsheets run a cell that starts like a formula; one leading `'` keeps it text and the import strips it again. */
function escapeFormula(cell: string) {
  const numeric = cell.trim() !== '' && Number.isFinite(Number(cell))
  return !numeric && FORMULA_START.test(cell) ? `'${cell}` : cell
}

function unescapeFormula(cell: string) {
  return cell.startsWith("'") && FORMULA_START.test(cell) ? cell.slice(1) : cell
}

function recordOf(
  columns: readonly (Column & { coerce: Coerce | null })[],
  cells: readonly string[],
) {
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

/** Turns CSV rows under a header of field keys (`seo.slug` for nested) into validated items; empty cells take defaults, lists split on `|`, `$` columns are ignored. */
export function csvItems<C extends CollectionSchema>(
  collection: C,
  options: { onUnknownColumns?: (keys: string[]) => void } = {},
) {
  return async function* items(
    rows: AsyncIterable<string[]>,
  ): AsyncGenerator<CsvItemResult<C>> {
    let columns: (Column & { coerce: Coerce | null })[] | undefined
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

export interface CsvImportOptions {
  delimiter?: CsvDelimiter
  /** Items per import request. Defaults to 1,000. */
  batchSize?: number
  /** Validates every row without importing. */
  dryRun?: boolean
  /** Errors kept in the result; later ones only count. Defaults to 100. */
  maxErrors?: number
}

export interface CsvImportResult {
  rows: number
  imported: number
  failedRows: number
  errors: CsvRowError[]
  /** Header columns naming no field; their cells are ignored. */
  unknownColumns: string[]
}

/** A batch failed to import; `result.imported` items were committed before it, so re-importing the file adds them again. */
export class CsvImportError extends Error {
  constructor(
    readonly result: CsvImportResult,
    /** The first row of the batch that failed. */
    readonly failedAtRow: number,
    options: { cause: unknown },
  ) {
    super(
      `CSV import failed at row ${failedAtRow} after importing ${result.imported} items`,
      options,
    )
    this.name = 'CsvImportError'
  }
}

/** Streams CSV into a collection in batches, reporting invalid rows. */
export async function importCsv<C extends CollectionSchema>(
  client: CollectionClient<C>,
  source: CsvSource,
  options: CsvImportOptions = {},
) {
  const { batchSize = 1000, dryRun = false, maxErrors = 100 } = options
  const result: CsvImportResult = {
    rows: 0,
    imported: 0,
    failedRows: 0,
    errors: [],
    unknownColumns: [],
  }
  let batch: CollectionInput<C>[] = []
  let batchStart = 1
  const flush = async () => {
    if (!dryRun && batch.length > 0) {
      try {
        result.imported += await client.import(batch)
      } catch (error) {
        throw new CsvImportError({ ...result }, batchStart, { cause: error })
      }
    }
    batch = []
  }
  const items = csvItems(client.collection, {
    onUnknownColumns: (keys) => {
      result.unknownColumns = keys
    },
  })
  for await (const entry of items(csvRows(options)(source))) {
    result.rows = entry.row
    if ('issues' in entry) {
      result.failedRows += 1
      if (result.errors.length < maxErrors) result.errors.push(entry)
      continue
    }
    if (batch.length === 0) batchStart = entry.row
    batch.push(entry.item as CollectionInput<C>)
    // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
    if (batch.length >= batchSize) await flush()
  }
  await flush()
  return result
}

function leafColumns(schema: z.ZodType, prefix: string[]): Column[] {
  const unwrapped = unwrapZodSchema(schema)
  if (!(unwrapped instanceof z.ZodObject) || isRichTextField(schema)) {
    return [{ key: prefix.join('.'), path: prefix, schema }]
  }
  return Object.entries(unwrapped.shape as Record<string, z.ZodType>).flatMap(
    ([key, child]) => leafColumns(child, [...prefix, key]),
  )
}

function richtextText(node: unknown): string {
  if (!node || typeof node !== 'object') return ''
  const { text, content, type } = node as {
    text?: string
    content?: unknown[]
    type?: string
  }
  const inner =
    text ?? (content ?? []).map((child) => richtextText(child)).join('')
  return type === 'paragraph' || type === 'heading' ? `${inner}\n` : inner
}

function cellOf(
  value: unknown,
  schema: z.ZodType | null,
  richtext: 'json' | 'text',
) {
  if (value === null || value === undefined) return ''
  if (schema && isRichTextField(schema) && richtext === 'text') {
    return richtextText(value).replace(/\n+$/u, '')
  }
  if (Array.isArray(value)) {
    const scalars = value.every(
      (part) => typeof part !== 'object' && !String(part).includes('|'),
    )
    return scalars ? value.join('|') : JSON.stringify(value)
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

function quoteCell(cell: string, delimiter: CsvDelimiter) {
  return /["\r\n]/u.test(cell) ||
    cell.includes(delimiter) ||
    cell !== cell.trim()
    ? `"${cell.replaceAll('"', '""')}"`
    : cell
}

export interface CsvExportOptions {
  delimiter?: CsvDelimiter
  /** Defaults to `json`, which imports back unchanged. */
  richtext?: 'json' | 'text'
}

/** Streams items as CSV text, header first, in the shape `importCsv` reads back. A text cell that starts like a spreadsheet formula gets a leading `'`. */
export function exportCsv<C extends CollectionSchema>(
  collection: C,
  items: AsyncIterable<CollectionItem<C>>,
  options: CsvExportOptions = {},
) {
  return csvLines(collection, items, options)
}

async function* csvLines<C extends CollectionSchema>(
  collection: C,
  items: AsyncIterable<CollectionItem<C>>,
  { delimiter = ',', richtext = 'json' }: CsvExportOptions,
) {
  const columns = leafColumns(collection.fields, [])
  const line = (cells: string[]) =>
    `${cells.map((cell) => quoteCell(escapeFormula(cell), delimiter)).join(delimiter)}\r\n`
  yield line([...SYSTEM_COLUMNS, ...columns.map((column) => column.key)])
  for await (const item of items) {
    const data = item.data as Record<string, unknown>
    yield line([
      item.id,
      item.createdAt,
      item.updatedAt,
      ...columns.map(({ path, schema }) =>
        cellOf(
          path.reduce<unknown>(
            (value, key) =>
              (value as Record<string, unknown> | undefined)?.[key],
            data,
          ),
          schema,
          richtext,
        ),
      ),
    ])
  }
}
