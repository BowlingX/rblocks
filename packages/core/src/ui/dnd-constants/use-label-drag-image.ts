'use client'

import { useCallback } from 'react'

import { useOptionalTheme } from '#ui/theme'

import { createDragPreview } from './create-drag-preview.js'

export function useLabelDragImage() {
  const portalContainer = useOptionalTheme()?.portalContainer ?? null
  return useCallback(
    (dataTransfer: DataTransfer, label: string) => {
      const preview = createDragPreview(label, portalContainer)
      dataTransfer.setDragImage(preview, 0, 0)
      requestAnimationFrame(() => preview.remove())
    },
    [portalContainer],
  )
}
