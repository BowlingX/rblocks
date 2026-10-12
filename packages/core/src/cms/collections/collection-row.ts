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
  /** The ids from the root of the draft tree down to the item; only grid rows of trees carry them. */
  treePath?: GridItem['treePath']
  /** The draft's references; only grid rows carry them. */
  references?: GridItem['references']
}

/** A listed item: its system fields and draft data. */
export type CollectionRow = ItemFields & RowData

export function toCollectionRow(
  row: FragmentType<typeof ContentCollectionItemFragment> & RowData,
): CollectionRow {
  return {
    ...unmask(ContentCollectionItemFragment, row),
    draftData: row.draftData,
    treePath: row.treePath,
    references: row.references,
  }
}

/** The ids of a confirm subject; null without one. */
export const rowIds = (rows: readonly CollectionRow[] | null) =>
  rows === null ? null : rows.map((row) => row.rowId)
