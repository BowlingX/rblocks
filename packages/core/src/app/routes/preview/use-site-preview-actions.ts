'use client'

import { useCallback } from 'react'

import type { SitePreviewMenuProps } from '#ui/preview/site-preview-menu.jsx'

import { useWorkspaceTarget } from '#app/routes/editor/use-workspace-kind.js'

import { useOpenSitePreview } from './use-open-site-preview.js'
import { usePreviewResolution } from './use-preview-resolution.js'
import { usePreviewTarget } from './use-preview-target.js'

export function useSitePreviewActions(): SitePreviewMenuProps | null {
  const { documentId, isNested, isTemplate } = usePreviewTarget()
  const workspace = useWorkspaceTarget()
  const { at, selectedVariantId } = usePreviewResolution()
  const { enabled, pending, open } = useOpenSitePreview()
  const openDraft = useCallback(() => {
    if (documentId)
      void open({ documentId }, false, {
        at,
        variants: !at && selectedVariantId ? [selectedVariantId] : [],
      })
  }, [documentId, open, at, selectedVariantId])
  const openLive = useCallback(() => {
    if (documentId) void open({ documentId }, true)
  }, [documentId, open])
  if (
    !enabled ||
    !documentId ||
    isNested ||
    isTemplate ||
    workspace?.kind !== 'document'
  )
    return null
  return { disabled: pending, onOpenDraft: openDraft, onOpenLive: openLive }
}
