import type {
  DocumentVariantFragment as DocumentVariantData,
  PublishHistoryAction,
} from '#gql/graphql.js'
import type { UserBadgeProps } from '#ui/user-badge'

import { byOrderIndexAsc } from '#cms/document-variants'

import type { DocumentHistoryRow } from './use-document-history.js'

const NULL_GROUP_KEY = '__none__'

/** One published or unpublished version of a document variant or collection item. */
export interface HistoryVersionRow {
  kind: 'entry'
  rowId: string
  action: PublishHistoryAction
  createdAt: string
  /** The newest published version. */
  isCurrent: boolean
  createdByUser?: UserBadgeProps['user']
  publishedByUser?: UserBadgeProps['user']
}

export type HistoryEntryRow = DocumentHistoryRow & HistoryVersionRow

/** Grid rows of a newest-first version list; the newest one is current while published. */
export function toVersionRows<T extends { action: PublishHistoryAction }>(
  rows: readonly T[],
) {
  return rows.map((row, index) => ({
    ...row,
    kind: 'entry' as const,
    isCurrent: index === 0 && row.action === 'publish',
  }))
}

export interface HistoryGroupRow {
  kind: 'group'
  id: string
  variantId: string | null
  variantName: string
  subRows: HistoryEntryRow[]
}

export type HistoryGridRow = HistoryGroupRow | HistoryVersionRow

type VariantMeta = Pick<
  DocumentVariantData,
  'rowId' | 'displayName' | 'orderIndex'
>

export function groupHistoryByVariant(
  rows: DocumentHistoryRow[],
  variants: VariantMeta[],
  deletedVariantLabel: string,
): HistoryGroupRow[] {
  const variantById = new Map(
    variants.map((variant) => [variant.rowId, variant]),
  )
  const orderRank = new Map(
    variants
      .toSorted(byOrderIndexAsc)
      .map((variant, index) => [variant.rowId, index] as const),
  )

  const buckets = Map.groupBy(rows, (row) => row.variantId ?? NULL_GROUP_KEY)

  const groups = [...buckets].map(([key, bucketRows]): HistoryGroupRow => {
    const variant = key === NULL_GROUP_KEY ? undefined : variantById.get(key)
    const subRows: HistoryEntryRow[] = toVersionRows(bucketRows)
    return {
      kind: 'group',
      id: `group:${key}`,
      variantId: key === NULL_GROUP_KEY ? null : key,
      variantName: variant?.displayName ?? deletedVariantLabel,
      subRows,
    }
  })

  const rankOf = (group: HistoryGroupRow) =>
    orderRank.get(group.variantId ?? '') ?? Number.POSITIVE_INFINITY

  return groups.toSorted((a, b) => rankOf(a) - rankOf(b))
}
