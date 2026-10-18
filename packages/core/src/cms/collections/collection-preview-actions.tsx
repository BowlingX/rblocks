'use client'

import { useCallback } from 'react'

import type { CollectionSchema } from '#schema/collection.js'

import { useOpenSitePreview } from '#app/routes/preview/use-open-site-preview.js'
import { SitePreviewMenu } from '#ui/preview/site-preview-menu.jsx'

export function CollectionPreviewActions({
  collection,
  itemId,
  disabled,
}: {
  collection: CollectionSchema
  itemId: string
  disabled?: boolean
}) {
  const { enabled, pending, open } = useOpenSitePreview()
  const openDraft = useCallback(() => {
    void open({ collection, itemId }, false)
  }, [collection, itemId, open])
  const openLive = useCallback(() => {
    void open({ collection, itemId }, true)
  }, [collection, itemId, open])
  if (!enabled || !collection.previewUrl) return null
  return (
    <SitePreviewMenu
      disabled={disabled || pending}
      onOpenDraft={openDraft}
      onOpenLive={openLive}
    />
  )
}
