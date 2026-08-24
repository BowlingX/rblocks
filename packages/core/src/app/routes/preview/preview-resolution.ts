import type { PreviewSource } from '#ui/preview'

export interface PreviewResolution {
  source: PreviewSource
  at: string | null
  selectedVariantId: string | null
  renderVariantId: string | null
  resolvedVariantId: string | null
  activeAtDateId: string | null
  publishedRoot: boolean
  publishedSymbols: boolean
  resolving: boolean
}

export interface PreviewResolutionInputs {
  source: PreviewSource
  at: string | null
  /** Templates never publish themselves; live renders their draft root with published symbols. */
  template: boolean
  selectedVariantId: string | null
  activeAtDateId: string | null
  defaultVariantId: string | null
  defaultVariantLoading: boolean
}

function renderVariantFor({
  source,
  at,
  template,
  selectedVariantId,
  defaultVariantId,
}: PreviewResolutionInputs) {
  if (source === 'live') return template ? selectedVariantId : null
  return at == null ? selectedVariantId : defaultVariantId
}

export function resolvePreview(
  inputs: PreviewResolutionInputs,
): PreviewResolution {
  const { source, at, template, selectedVariantId } = inputs
  const { activeAtDateId, defaultVariantId, defaultVariantLoading } = inputs
  const live = source === 'live'
  const dateLocked = !live && at != null
  return {
    source,
    at,
    selectedVariantId,
    renderVariantId: renderVariantFor(inputs),
    resolvedVariantId: live ? activeAtDateId : defaultVariantId,
    activeAtDateId,
    publishedRoot: live && !template,
    publishedSymbols: live && template,
    resolving: dateLocked && defaultVariantLoading,
  }
}
