'use client'

import { useMemo } from 'react'

import { createPortal } from 'react-dom'
import { useShallow } from 'zustand/react/shallow'

import {
  ContentControls,
  type ContentControlsProps,
} from '#tiptap/content-controls'

import { useEditorCanvasStore } from '../canvas/editor-canvas-context.js'
import { useEditorStore } from '../editor-store-context.js'
import { useRichTextEditingStore } from './richtext-store-context.js'

type CanvasContentControlsProps = Omit<
  ContentControlsProps,
  'revision' | 'isMoving'
>

/** Follows the canvas and the edited field on it. */
function FollowingControls(props: CanvasContentControlsProps) {
  const zoom = useEditorCanvasStore((s) => s.zoom)
  const isMoving = useEditorStore((s) => s.isCanvasTransforming)
  const { canvasPosition, dimensions } = useRichTextEditingStore(
    useShallow((s) => ({
      canvasPosition: s.canvasPosition,
      dimensions: s.dimensions,
    })),
  )
  const revision = useMemo(
    () => ({ zoom, canvasPosition, dimensions }),
    [zoom, canvasPosition, dimensions],
  )
  return <ContentControls {...props} revision={revision} isMoving={isMoving} />
}

/** The controls on the edited field's text, drawn over the canvas at the same size at every zoom. */
export function CanvasContentControls(props: CanvasContentControlsProps) {
  const layer = useRichTextEditingStore((s) => s.controlsLayer)
  return layer && createPortal(<FollowingControls {...props} />, layer)
}
