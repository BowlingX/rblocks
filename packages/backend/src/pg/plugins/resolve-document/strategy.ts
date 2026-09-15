import type { Permission } from '@rblocks/core/cms/static'

export interface VariantStrategy {
  at: Date
  /** Present in draft mode; null previews the date-resolved default draft. */
  draftVariantId?: string | null
  /** Draft mode only: inline published symbol content instead of drafts. */
  publishedSymbols?: boolean
}

export function isDraft(strategy: VariantStrategy) {
  return strategy.draftVariantId !== undefined
}

export function requiredPermission(strategy: VariantStrategy): Permission {
  return isDraft(strategy) ? 'content_read' : 'content_read_published'
}

function parseAt(raw: string | null | undefined) {
  if (raw == null) return new Date()
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? new Date() : d
}

export function strategyFromArgs(
  at: string | null | undefined,
  variantId: string | null | undefined,
  publishedSymbols: boolean | null | undefined,
): VariantStrategy {
  if (variantId != null) {
    return {
      at: parseAt(at),
      draftVariantId: variantId.length > 0 ? variantId : null,
      publishedSymbols: publishedSymbols === true,
    }
  }
  return { at: parseAt(at) }
}
