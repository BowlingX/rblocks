import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { byOrderIndexAsc, byOrderIndexDesc } from './variant-order.js'

function servesAt(variant: DocumentVariantData, at: Date) {
  if (variant.status === 'draft') return false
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

/** Client mirror of `app_public.resolve_active_variant`, fed by the subscription-synced list. */
export function resolveActiveVariantAt(
  variants: readonly DocumentVariantData[],
  at = new Date(),
) {
  const candidates = variants.filter((variant) => servesAt(variant, at))
  return candidates.toSorted(byResolutionPriority)[0] ?? null
}

/** Client mirror of `app_public.resolve_default_variant`: the active variant, else the baseline. */
export function resolveDefaultVariantAt(
  variants: readonly DocumentVariantData[],
  at = new Date(),
) {
  return (
    resolveActiveVariantAt(variants, at) ??
    variants.toSorted(byOrderIndexAsc)[0] ??
    null
  )
}
