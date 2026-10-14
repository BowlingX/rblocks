import type { PreviewSnapshotRead } from '#cms/preview'
import type { PreviewSource } from '#ui/preview'

export interface PreviewResolution {
  source: PreviewSource
  at: string | null
  selectedVariantId: string | null
  /** Null while there is nothing to read. */
  read: PreviewSnapshotRead | null
  /** The variant shown while locked: the live one, or the draft a simulated date picks. */
  resolvedVariantId: string | null
  activeAtDateId: string | null
}

export interface PreviewTarget {
  source: PreviewSource
  at: string | null
  /** Templates never publish themselves; live renders their draft root with published symbols. */
  template: boolean
  selectedVariantId: string | null
}

/** What a preview reads: live content, the draft a simulated date picks, or the selected draft pinned. */
export function previewRead({
  source,
  at,
  template,
  selectedVariantId,
}: PreviewTarget): PreviewSnapshotRead | null {
  if (source === 'live' && !template) {
    return { context: { at }, published: true, publishedSymbols: false }
  }
  if (source === 'draft' && at != null) {
    return { context: { at }, published: false, publishedSymbols: false }
  }
  return selectedVariantId
    ? {
        context: { at, variants: [selectedVariantId] },
        published: false,
        publishedSymbols: source === 'live',
      }
    : null
}

export function resolvePreview(
  target: PreviewTarget & {
    activeAtDateId: string | null
    draftAtDateId: string | null
  },
): PreviewResolution {
  return {
    source: target.source,
    at: target.at,
    selectedVariantId: target.selectedVariantId,
    read: previewRead(target),
    resolvedVariantId:
      target.source === 'live' ? target.activeAtDateId : target.draftAtDateId,
    activeAtDateId: target.activeAtDateId,
  }
}
