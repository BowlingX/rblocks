import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import type { CollectionSchema } from '#schema/collection.js'

import { GraphQLRequestError } from '#cms/execute-graphql.js'
import { type ContentSource, contentRequest } from '#content/source.js'

import type { DraftRow, PageReader } from './page-reader.js'
import type { CollectionItem, CollectionWriteReceipt } from './types.js'

import { WrittenItemUnreadableError } from './written-item-unreadable-error.js'

/** What a write of a client resolves to: the item read back or, with `receipts: true`, its receipt. */
export type WriteOutcome<
  C extends CollectionSchema,
  R extends boolean,
> = R extends true ? CollectionWriteReceipt : CollectionItem<C>

type WritePayload = {
  item?:
    | { id: string; revision: number; result?: DraftRow | null }
    | { result?: ({ rowId: string; revision: number } & DraftRow) | null }
    | null
} | null

function writtenOf(data: WritePayload) {
  const item = data?.item
  if (item && 'id' in item) {
    return {
      receipt: { id: item.id, revision: item.revision },
      row: item.result,
    }
  }
  const row = item?.result
  return {
    receipt: row ? { id: row.rowId, revision: row.revision } : null,
    row,
  }
}

/**
 * Sends the writes of a client and resolves each to its answer and outcome; a
 * saved write resolves to its receipt with `receipts`, also beside errors. A
 * write that was saved but whose item could not be read back throws
 * {@link WrittenItemUnreadableError}.
 */
export function collectionWriter<C extends CollectionSchema, R extends boolean>(
  collection: C,
  source: ContentSource,
  reader: PageReader,
  receipts: R | undefined,
) {
  return async <D extends WritePayload, V extends { read?: boolean }>(
    document: TypedDocumentNode<D, V>,
    variables: V,
  ) => {
    const data = await contentRequest(source, document, {
      ...variables,
      read: !receipts,
    }).catch((error: unknown) => {
      const answered = error instanceof GraphQLRequestError ? error.data : null
      const saved = writtenOf(answered as WritePayload).receipt
      if (!saved) throw error
      if (receipts) return answered as D
      throw new WrittenItemUnreadableError(collection.name, saved, error)
    })
    const { receipt, row } = writtenOf(data)
    if (!receipt) {
      throw new Error(
        `Collection "${collection.name}": the write returned no item.`,
      )
    }
    if (receipts) return { data, outcome: receipt as WriteOutcome<C, R> }
    if (!row) throw new WrittenItemUnreadableError(collection.name, receipt)
    const item = reader.writtenItem(row, collection)
    return { data, outcome: item as WriteOutcome<C, R> }
  }
}

export type CollectionWrite<
  C extends CollectionSchema,
  R extends boolean,
> = ReturnType<typeof collectionWriter<C, R>>
