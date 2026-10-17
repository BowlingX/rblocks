import type {
  CollectionGridItemsQuery,
  ContentCollectionItemFragment as ItemFields,
} from '#gql/graphql.js'

import { ContentCollectionItemFragment } from '#content/collections/operations.js'
import {
  type FragmentType,
  useFragment as unmask,
} from '#gql/fragment-masking.js'

type GridItem = NonNullable<
  NonNullable<CollectionGridItemsQuery['collectionItemsList']>[number]
>

interface RowData {
  draftData?: unknown
  /** Ids from the tree root down to the item; only tree grid rows carry them. */
  treePath?: GridItem['treePath']
  references?: GridItem['references']
  pendingOperation?: GridItem['pendingOperation']
}

export type CollectionRow = ItemFields & RowData

export function toCollectionRow(
  row: FragmentType<typeof ContentCollectionItemFragment> & RowData,
): CollectionRow {
  return {
    ...unmask(ContentCollectionItemFragment, row),
    draftData: row.draftData,
    treePath: row.treePath,
    references: row.references,
    pendingOperation: row.pendingOperation,
  }
}

export const rowIds = (rows: readonly CollectionRow[] | null) =>
  rows === null ? null : rows.map((row) => row.rowId)
