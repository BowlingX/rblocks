import * as z from 'zod'

import type { CollectionItem } from '#content/collections/types.js'
import type { CollectionSchema } from '#schema/collection.js'

import { referencesAt } from '#content/collections/field-keys.js'
import { referenceTarget } from '#fields/reference/targets.js'
import { hasCustomControl, isRichTextField } from '#schema/field-meta.js'
import { unwrapZodSchema } from '#schema/unwrap.js'

import type { CsvDelimiter } from './rows.js'

import { escapeFormula } from './formula.js'

const SYSTEM_COLUMNS = ['$id', '$createdAt', '$updatedAt'] as const

export interface CsvExportOptions {
  delimiter?: CsvDelimiter
  /** Defaults to `json`, which imports back unchanged. */
  richtext?: 'json' | 'text'
  /** Whether the text starts with the header line; defaults to true. Leave it out of the parts after a file's first. */
  header?: boolean
}

type Write = (value: unknown) => string

interface Column {
  key: string
  path: string[]
  write: Write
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

const cellOf: Write = (value) => {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) {
    const scalars = value.every(
      (part) => typeof part !== 'object' && !String(part).includes('|'),
    )
    return scalars ? value.join('|') : JSON.stringify(value)
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

const referenceIds: Write = (value) =>
  referencesAt(value, [])
    .map(({ id }) => id)
    .join('|')

const richtextCell: Write = (value) => richtextText(value).replace(/\n+$/u, '')

function writerFor(schema: z.ZodType, richtext: CsvExportOptions['richtext']) {
  if (referenceTarget(schema) !== undefined) return referenceIds
  return richtext === 'text' && isRichTextField(schema) ? richtextCell : cellOf
}

function leafColumns(
  schema: z.ZodType,
  prefix: string[],
  richtext: CsvExportOptions['richtext'],
): Column[] {
  const unwrapped = unwrapZodSchema(schema)
  if (
    !(unwrapped instanceof z.ZodObject) ||
    isRichTextField(schema) ||
    hasCustomControl(schema)
  ) {
    return [
      {
        key: prefix.join('.'),
        path: prefix,
        write: writerFor(schema, richtext),
      },
    ]
  }
  return Object.entries(unwrapped.shape as Record<string, z.ZodType>).flatMap(
    ([key, child]) => leafColumns(child, [...prefix, key], richtext),
  )
}

function quoteCell(cell: string, delimiter: CsvDelimiter) {
  return /["\r\n]/u.test(cell) ||
    cell.includes(delimiter) ||
    cell !== cell.trim()
    ? `"${cell.replaceAll('"', '""')}"`
    : cell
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
  { delimiter = ',', richtext = 'json', header = true }: CsvExportOptions,
) {
  const columns = leafColumns(collection.fields, [], richtext)
  const line = (cells: string[]) =>
    `${cells.map((cell) => quoteCell(escapeFormula(cell), delimiter)).join(delimiter)}\r\n`
  if (header) {
    yield line([...SYSTEM_COLUMNS, ...columns.map((column) => column.key)])
  }
  for await (const item of items) {
    const data = item.data as Record<string, unknown>
    yield line([
      item.id,
      item.createdAt,
      item.updatedAt,
      ...columns.map(({ path, write }) =>
        write(
          path.reduce<unknown>(
            (value, key) =>
              (value as Record<string, unknown> | undefined)?.[key],
            data,
          ),
        ),
      ),
    ])
  }
}
