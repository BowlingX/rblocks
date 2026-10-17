import type * as z from 'zod'

import type { CollectionClient } from '#content/collections/client.js'
import type { CollectionInput } from '#content/collections/types.js'
import type { CollectionSchema } from '#schema/collection.js'

import { csvItems } from './items.js'
import { type CsvDelimiter, type CsvSource, csvRows } from './rows.js'

export interface CsvRowError {
  /** Data row, counting from 1 below the header. */
  row: number
  issues: z.core.$ZodIssue[]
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
