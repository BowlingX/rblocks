import type { PreviewSnapshotRead } from '#cms/preview'
import type { PreviewSource } from '#ui/preview'

export interface PreviewResolution {
  source: PreviewSource
  at: string | null
  selectedVariantId: string | null
  read: PreviewSnapshotRead | null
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

/** A snapshot's lists read drafts unless it reads published content, or a template's published symbols. */
export function listsReadDrafts(
  read: Pick<PreviewSnapshotRead, 'published'> & { publishedSymbols?: boolean },
) {
  return !(read.published || read.publishedSymbols)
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
