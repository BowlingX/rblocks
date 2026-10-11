import type { ContentCollectionItemFragment as ItemFields } from '#gql/graphql.js'

import { ContentCollectionItemFragment } from '#content/collections/operations.js'
import {
  type FragmentType,
  useFragment as unmask,
} from '#gql/fragment-masking.js'

/** A listed item: its system fields and draft data. */
export type CollectionRow = ItemFields & { draftData?: unknown }

type StoredRow = FragmentType<typeof ContentCollectionItemFragment> & {
  draftData?: unknown
}

export function toCollectionRow(row: StoredRow): CollectionRow {
  return {
    ...unmask(ContentCollectionItemFragment, row),
    draftData: row.draftData,
  }
}
