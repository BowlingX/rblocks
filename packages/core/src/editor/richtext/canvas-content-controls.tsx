'use client'

import { useMemo } from 'react'

import type { Editor } from '@tiptap/react'

import { createPortal } from 'react-dom'
import { useShallow } from 'zustand/react/shallow'

import type { RichTextTablesMeta } from '#schema'

import { ContentControls } from '#tiptap/content-controls'

import { useEditorCanvasStore } from '../canvas/editor-canvas-context.js'
import { useRichTextEditingStore } from './richtext-store-context.js'

interface CanvasContentControlsProps {
  editor: Editor
  tables: RichTextTablesMeta | null
}

/** The controls on the tables of the edited field, drawn over the canvas at the same size at every zoom. */
export function CanvasContentControls({
  editor,
  tables,
}: CanvasContentControlsProps) {
  const zoom = useEditorCanvasStore((s) => s.zoom)
  const { controlsLayer, canvasPosition, dimensions } = useRichTextEditingStore(
    useShallow((s) => ({
      controlsLayer: s.controlsLayer,
      canvasPosition: s.canvasPosition,
      dimensions: s.dimensions,
    })),
  )
  const revision = useMemo(
    () => ({ zoom, canvasPosition, dimensions }),
    [zoom, canvasPosition, dimensions],
  )
  if (!controlsLayer) return null
  return createPortal(
    <ContentControls editor={editor} tables={tables} revision={revision} />,
    controlsLayer,
  )
}
