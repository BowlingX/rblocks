'use client'

import { useMemo } from 'react'

import { resolveVariantAt, useDocumentVariants } from '#cms/document-variants'

import { type PreviewResolution, resolvePreview } from './preview-resolution.js'
import { usePreviewSource, useSimulatedDate } from './use-preview-mode.js'
import { usePreviewTarget } from './use-preview-target.js'

export function usePreviewResolution(): PreviewResolution {
  const {
    documentId,
    variantId: selectedVariantId,
    isTemplate,
  } = usePreviewTarget()
  const { value: at } = useSimulatedDate()
  const { source } = usePreviewSource()
  const { variants } = useDocumentVariants(documentId, null)

  const resolved = useMemo(() => {
    const moment = at ? new Date(at) : new Date()
    return {
      activeAtDateId: resolveVariantAt(variants, { at: moment })?.rowId ?? null,
      draftAtDateId:
        resolveVariantAt(variants, { at: moment, drafts: true })?.rowId ?? null,
    }
  }, [variants, at])

  return useMemo(
    () =>
      resolvePreview({
        source,
        at,
        template: isTemplate,
        selectedVariantId,
        activeAtDateId: resolved.activeAtDateId,
        draftAtDateId: resolved.draftAtDateId,
      }),
    [source, at, isTemplate, selectedVariantId, resolved],
  )
}
