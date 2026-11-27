import type { CollectionItem } from '@rblocks/core/content'
import type { CollectionSchema } from '@rblocks/core/schema'

import { csvItems, csvRecords, exportCsv } from '@rblocks/core/content'
import { formIssuesOf } from '@rblocks/core/schema'

import type { NativeMessages } from '#protocol'
import type { PayloadOutput, ReplyOutput } from '#protocol/catalog.js'

import { asJson } from '../inspector/ui-schema-json.js'

type CsvRead = PayloadOutput<NativeMessages, 'csv.read'>
type CsvReadReply = ReplyOutput<NativeMessages, 'csv.read'>
type CsvWrite = PayloadOutput<NativeMessages, 'csv.write'>

async function* each<T>(values: Iterable<T>) {
  yield* values
}

/** Reads a part of a CSV file as `csv.read` does, without state between parts: the reply carries what the next part needs. */
export async function readCsvPart(
  collection: CollectionSchema,
  { text, reading, last }: Omit<CsvRead, 'collection'>,
): Promise<CsvReadReply> {
  const { records, rest, delimiter } = csvRecords(text, {
    delimiter: reading?.delimiter,
    last,
  })
  const columns = reading?.columns ?? records.shift()
  const reply: CsvReadReply = {
    items: [],
    invalid: [],
    rest,
    reading: null,
    unknownColumns: [],
  }
  if (!columns || !delimiter) return reply
  const offset = reading?.row ?? 0
  const read = csvItems(collection, {
    onUnknownColumns: (keys) => {
      if (!reading) reply.unknownColumns = keys
    },
  })
  for await (const result of read(each([columns, ...records]))) {
    const row = offset + result.row
    if ('item' in result) reply.items.push({ row, data: asJson(result.item) })
    else {
      reply.invalid.push({
        row,
        issues: formIssuesOf(collection.fields, result.issues),
      })
    }
  }
  reply.reading = { columns, delimiter, row: offset + records.length }
  return reply
}

/** Items as CSV lines, as `csv.write` answers them. */
export async function csvText(
  collection: CollectionSchema,
  { items, header, richtext }: Omit<CsvWrite, 'collection'>,
) {
  let text = ''
  const stored = items as unknown as CollectionItem<CollectionSchema>[]
  for await (const line of exportCsv(collection, each(stored), {
    header,
    richtext,
  })) {
    text += line
  }
  return text
}
