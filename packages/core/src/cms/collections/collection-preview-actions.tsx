'use client'

import { useMemo } from 'react'

import type { CollectionSchema } from '#schema/collection.js'

import { useSitePreviewMenu } from '#app/routes/preview/use-site-preview-actions.js'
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
  const target = useMemo(() => ({ collection, itemId }), [collection, itemId])
  const menu = useSitePreviewMenu(target)
  if (!menu || !collection.previewUrl) return null
  return <SitePreviewMenu {...menu} disabled={disabled || menu.disabled} />
}
