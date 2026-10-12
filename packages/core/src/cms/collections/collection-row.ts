import type { ContentCollectionItemFragment as ItemFields } from '#gql/graphql.js'

import { ContentCollectionItemFragment } from '#content/collections/operations.js'
import {
  type FragmentType,
  useFragment as unmask,
} from '#gql/fragment-masking.js'

interface RowData {
  draftData?: unknown
  /** Titles of the items the draft references, by id; only grid rows carry them. */
  referencedItemTitles?: unknown
}

/** A listed item: its system fields and draft data. */
export type CollectionRow = ItemFields & RowData

export function toCollectionRow(
  row: FragmentType<typeof ContentCollectionItemFragment> & RowData,
): CollectionRow {
  return {
    ...unmask(ContentCollectionItemFragment, row),
    draftData: row.draftData,
    referencedItemTitles: row.referencedItemTitles,
  }
}

/** The ids of a confirm subject; null without one. */
export const rowIds = (rows: readonly CollectionRow[] | null) =>
  rows === null ? null : rows.map((row) => row.rowId)
