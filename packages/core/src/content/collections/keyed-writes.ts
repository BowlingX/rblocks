import { chunk } from 'es-toolkit'

import type { CollectionSchema } from '#schema/collection.js'

import { type ContentSource, contentRequest } from '#content/source.js'

import type { PageReader } from './page-reader.js'
import type {
  CollectionImportOptions,
  CollectionImportResult,
  CollectionInput,
  CollectionUniqueKey,
} from './types.js'

import {
  ContentImportCollectionItemsMutation,
  ContentUpsertCollectionItemMutation,
} from './operations.js'

const IMPORT_CHUNK = 10_000

const addImport = (
  sum: CollectionImportResult,
  part: CollectionImportResult | null | undefined,
) =>
  part
    ? {
        ids: [...sum.ids, ...part.ids],
        created: sum.created + part.created,
        updated: sum.updated + part.updated,
        unchanged: sum.unchanged + part.unchanged,
      }
    : sum

async function importInOrder(
  batches: readonly (readonly unknown[])[],
  send: (
    batch: readonly unknown[],
  ) => Promise<CollectionImportResult | null | undefined>,
  sum: CollectionImportResult,
): Promise<CollectionImportResult> {
  const [batch, ...rest] = batches
  if (!batch) return sum
  return importInOrder(rest, send, addImport(sum, await send(batch)))
}

/** Upserts and imports of one collection's items; inputs are validated before the first request. */
export function keyedWrites<C extends CollectionSchema>(
  collection: C,
  source: ContentSource,
  reader: PageReader,
) {
  return {
    /** Adds the item or patches the one holding its `key` value, in draft or live data, with the fields `input` names. */
    async upsert(key: CollectionUniqueKey<C>, input: CollectionInput<C>) {
      const data = await contentRequest(
        source,
        ContentUpsertCollectionItemMutation,
        {
          collection: collection.name,
          key,
          data: collection.fields.parse(input),
          fields: Object.keys(input),
        },
      )
      return {
        item: reader.writtenItem(data, collection),
        created: data.item?.created ?? false,
      }
    },
    /** Adds items in order, 10,000 per request, all of a request or none; with `upsert`, an item holding an input's key is patched instead. */
    async import(
      inputs: readonly CollectionInput<C>[],
      { upsert, fields }: CollectionImportOptions<C> = {},
    ) {
      const items = inputs.map((input) => {
        const data = collection.fields.parse(input)
        return upsert ? { data, fields: fields ?? Object.keys(input) } : data
      })
      const send = async (batch: readonly unknown[]) => {
        const data = await contentRequest(
          source,
          ContentImportCollectionItemsMutation,
          { collection: collection.name, items: batch, upsert: upsert ?? null },
        )
        return data.importCollectionItems
      }
      return await importInOrder(chunk(items, IMPORT_CHUNK), send, {
        ids: [],
        created: 0,
        updated: 0,
        unchanged: 0,
      })
    },
  }
}
