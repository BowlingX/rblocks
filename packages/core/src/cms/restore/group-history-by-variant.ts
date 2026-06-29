import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { byOrderIndexDesc } from '#cms/document-variants'

import type { DocumentHistoryRow } from './use-document-history.js'

const NULL_GROUP_KEY = '__none__'

export type HistoryEntryRow = DocumentHistoryRow & {
  kind: 'entry'
  isCurrent: boolean
}

export interface HistoryGroupRow {
  kind: 'group'
  id: string
  variantId: string | null
  variantName: string
  subRows: HistoryEntryRow[]
}

export type HistoryGridRow = HistoryGroupRow | HistoryEntryRow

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
    [...variants]
      .toSorted(byOrderIndexDesc)
      .map((variant, index) => [variant.rowId, index] as const),
  )

  const buckets = new Map<string, DocumentHistoryRow[]>()
  for (const row of rows) {
    const key = row.variantId ?? NULL_GROUP_KEY
    const bucket = buckets.get(key)
    if (bucket) bucket.push(row)
    else buckets.set(key, [row])
  }

  const groups = [...buckets].map(([key, bucketRows]): HistoryGroupRow => {
    const variant = key === NULL_GROUP_KEY ? undefined : variantById.get(key)
    const subRows: HistoryEntryRow[] = bucketRows.map((row, index) => ({
      ...row,
      kind: 'entry',
      isCurrent: index === 0 && row.action === 'publish',
    }))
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
