import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { byOrderIndexDesc } from './variant-order.js'

function servesAt(variant: DocumentVariantData, at: Date) {
  if (variant.startAt && new Date(variant.startAt) > at) return false
  if (variant.endAt && new Date(variant.endAt) <= at) return false
  return true
}

function byResolutionPriority(a: DocumentVariantData, b: DocumentVariantData) {
  const byOrder = byOrderIndexDesc(a, b)
  if (byOrder !== 0) return byOrder
  const startA = a.startAt ?? ''
  const startB = b.startAt ?? ''
  if (startA !== startB) return startA < startB ? 1 : -1
  return a.rowId < b.rowId ? -1 : 1
}

export function resolveVariantAt(
  variants: readonly DocumentVariantData[],
  { at = new Date(), drafts = false }: { at?: Date; drafts?: boolean } = {},
) {
  const candidates = variants.filter(
    (variant) =>
      (drafts || variant.status !== 'draft') && servesAt(variant, at),
  )
  return candidates.toSorted(byResolutionPriority)[0] ?? null
}
