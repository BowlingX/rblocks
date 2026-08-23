'use client'

import { Suspense, lazy, useCallback } from 'react'

import type { ViewportPresetId } from '#ui/viewport-presets'

import { useOpenPreview } from '#app/routes/preview/use-open-preview.js'
import { useIsPreviewRoute } from '#app/routes/preview/use-preview-mode.js'
import { EditorCanvasArea } from '#editor/editor-canvas-area.jsx'

const PreviewOverlay = lazy(() =>
  import('#app/routes/preview/preview-overlay.jsx').then((module) => ({
    default: module.PreviewOverlay,
  })),
)

/**
 * Editor route content for `/documents/:documentTreeId/*`. A trailing
 * `/preview` segment keeps the canvas mounted and layers the preview above it.
 */
export function DocumentRoute() {
  const isPreview = useIsPreviewRoute()
  const openPreview = useOpenPreview()

  const handlePlay = useCallback(
    (presetId: ViewportPresetId) => {
      openPreview?.({ viewport: presetId })
    },
    [openPreview],
  )

  return (
    <>
      <EditorCanvasArea
        onPlay={openPreview ? handlePlay : undefined}
        suspendKeyBindings={isPreview}
      />
      {isPreview && (
        <Suspense fallback={null}>
          <PreviewOverlay />
        </Suspense>
      )}
    </>
  )
}
