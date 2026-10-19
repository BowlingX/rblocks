import type * as z from 'zod'

import { get } from 'es-toolkit/compat'

import type { CollectionClient } from '#content/collections/client.js'
import type {
  CollectionFieldKey,
  CollectionImportResult,
  CollectionInput,
  CollectionUniqueKey,
} from '#content/collections/types.js'
import type { CollectionSchema } from '#schema/collection.js'

import { isItemReference } from '#fields/reference/helpers.js'

import { csvItems } from './items.js'
import { type CsvDelimiter, type CsvSource, csvRows } from './rows.js'

export interface CsvRowError {
  /** Data row, counting from 1 below the header. */
  row: number
  issues: z.core.$ZodIssue[]
}

export interface CsvImportOptions<
  C extends CollectionSchema = CollectionSchema,
> {
  delimiter?: CsvDelimiter
  /** Items per import request. Defaults to 1,000. */
  batchSize?: number
  /** Validates every row without importing. */
  dryRun?: boolean
  /** Errors kept in the result; later ones only count. Defaults to 100. */
  maxErrors?: number
  /** A unique field; a row whose value of it an item holds updates that item's columns. Rows without a key or repeating one fail. */
  upsert?: CollectionUniqueKey<C>
}

export interface CsvImportResult extends Omit<CollectionImportResult, 'ids'> {
  rows: number
  /** Rows written: created, updated or matched unchanged. */
  imported: number
  failedRows: number
  errors: CsvRowError[]
  /** Header columns naming no field; their cells are ignored. */
  unknownColumns: string[]
}

/** A batch failed to import; `result.imported` rows were committed before it, so re-importing the file adds them again unless it upserts. */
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

function keyValue(item: unknown, path: readonly string[]) {
  const value: unknown = get(item, path)
  if (typeof value === 'string') return value
  return isItemReference(value) ? value.id : null
}

const flatCopy = (value: string) => ` ${value}`.slice(1)

function keyIssues(key: string) {
  const path = key.split('.')
  const rows = new Map<string, number>()
  const issue = (message: string): z.core.$ZodIssue[] => [
    { code: 'custom', path, message, input: undefined },
  ]
  return (item: unknown, row: number) => {
    const value = keyValue(item, path)
    if (value === null) return issue('Needs a value: it is the upsert key')
    const first = rows.get(value)
    if (first !== undefined) return issue(`Repeats the key of row ${first}`)
    rows.set(flatCopy(value), row)
    return null
  }
}

/** Streams CSV into a collection in batches, reporting invalid rows. */
export async function importCsv<C extends CollectionSchema>(
  client: CollectionClient<C>,
  source: CsvSource,
  options: CsvImportOptions<C> = {},
) {
  const { batchSize = 1000, dryRun = false, maxErrors = 100, upsert } = options
  const result: CsvImportResult = {
    rows: 0,
    imported: 0,
    created: 0,
    updated: 0,
    unchanged: 0,
    failedRows: 0,
    errors: [],
    unknownColumns: [],
  }
  const checkKey = upsert === undefined ? null : keyIssues(upsert)
  let fields: CollectionFieldKey<C>[] | undefined
  let batch: CollectionInput<C>[] = []
  let batchStart = 1
  const flush = async () => {
    if (!dryRun && batch.length > 0) {
      try {
        const written = await client.import(batch, { upsert, fields })
        result.imported += written.created + written.updated + written.unchanged
        result.created += written.created
        result.updated += written.updated
        result.unchanged += written.unchanged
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
    onFields: (names) => {
      fields = names
    },
  })
  const reject = (failed: CsvRowError) => {
    result.failedRows += 1
    if (result.errors.length < maxErrors) result.errors.push(failed)
  }
  for await (const entry of items(csvRows(options)(source))) {
    result.rows = entry.row
    if ('issues' in entry) {
      reject(entry)
      continue
    }
    const keyProblem = checkKey?.(entry.item, entry.row)
    if (keyProblem) {
      reject({ row: entry.row, issues: keyProblem })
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
