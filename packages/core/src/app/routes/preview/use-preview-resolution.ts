'use client'

import { useMemo } from 'react'

import {
  resolveActiveVariantAt,
  resolveDefaultVariantAt,
  useDocumentVariants,
} from '#cms/document-variants'

import { type PreviewResolution, resolvePreview } from './preview-resolution.js'
import { usePreviewSource, useSimulatedDate } from './use-preview-mode.js'
import { usePreviewTarget } from './use-preview-target.js'

function rowIdAt(variant: { rowId: string } | null) {
  return variant?.rowId ?? null
}

export function usePreviewResolution(): PreviewResolution {
  const {
    documentId,
    variantId: selectedVariantId,
    isTemplate,
  } = usePreviewTarget()
  const { value: at } = useSimulatedDate()
  const { source } = usePreviewSource()
  const { variants, loading } = useDocumentVariants(documentId, null)

  const resolved = useMemo(() => {
    const moment = at ? new Date(at) : new Date()
    return {
      activeAtDateId: rowIdAt(resolveActiveVariantAt(variants, moment)),
      defaultVariantId: rowIdAt(resolveDefaultVariantAt(variants, moment)),
    }
  }, [variants, at])

  return resolvePreview({
    source,
    at,
    template: isTemplate,
    selectedVariantId,
    activeAtDateId: resolved.activeAtDateId,
    defaultVariantId: resolved.defaultVariantId,
    defaultVariantLoading: loading,
  })
}
