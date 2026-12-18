'use client'

import { useMemo } from 'react'

import { useSearchParams } from 'react-router'

import { resolveVariantAt, useDocumentVariants } from '#cms/document-variants'

import { parseSourceParam } from './preview-path.js'
import { type PreviewResolution, resolvePreview } from './preview-resolution.js'
import { useSimulatedDate } from './use-preview-mode.js'
import { usePreviewTarget } from './use-preview-target.js'

const variantIdAt = (
  variants: Parameters<typeof resolveVariantAt>[0],
  at: Date | undefined,
  drafts: boolean,
) => resolveVariantAt(variants, { at, drafts })?.rowId ?? null

export function usePreviewResolution(): PreviewResolution {
  const {
    documentId,
    variantId: selectedVariantId,
    isTemplate,
  } = usePreviewTarget()
  const at = useSimulatedDate()
  const [params] = useSearchParams()
  const source = parseSourceParam(params.get('source')) ?? 'draft'
  const { variants } = useDocumentVariants(documentId, null)

  const resolved = useMemo(() => {
    const moment = at ? new Date(at) : undefined
    return {
      activeAtDateId: variantIdAt(variants, moment, false),
      draftAtDateId: variantIdAt(variants, moment, true),
    }
  }, [variants, at])

  return resolvePreview({
    source,
    at,
    template: isTemplate,
    selectedVariantId,
    activeAtDateId: resolved.activeAtDateId,
    draftAtDateId: resolved.draftAtDateId,
  })
}
