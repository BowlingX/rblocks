'use client'

import { useCallback, useMemo } from 'react'

import type { PreviewContext } from '#preview'

import { useWorkspaceTarget } from '#app/routes/editor/use-workspace-kind.js'

import type { SitePreviewTarget } from './preview-target-href.js'

import { useOpenSitePreview } from './use-open-site-preview.js'
import { useSimulatedDate } from './use-preview-mode.js'
import { usePreviewTarget } from './use-preview-target.js'

/** Draft and live launchers for one target, shaped for `SitePreviewMenu`; null when unavailable. */
export function useSitePreviewMenu(
  target: SitePreviewTarget | null,
  draftContext?: PreviewContext,
) {
  const { enabled, pending, open } = useOpenSitePreview()
  const onOpenDraft = useCallback(() => {
    if (target) void open(target, false, draftContext)
  }, [open, target, draftContext])
  const onOpenLive = useCallback(() => {
    if (target) void open(target, true)
  }, [open, target])
  return enabled && target
    ? { disabled: pending, onOpenDraft, onOpenLive }
    : null
}

export function useSitePreviewActions() {
  const { documentId, variantId, isNested, isTemplate } = usePreviewTarget()
  const workspace = useWorkspaceTarget()
  const at = useSimulatedDate()
  const target = useMemo(
    () => (documentId ? { documentId } : null),
    [documentId],
  )
  const draftContext = useMemo(
    () => ({
      at,
      variants: !at && variantId ? [variantId] : [],
    }),
    [at, variantId],
  )
  const menu = useSitePreviewMenu(target, draftContext)
  if (isNested || isTemplate || workspace?.kind !== 'document') return null
  return menu
}
