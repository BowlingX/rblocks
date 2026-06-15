'use client'

import { useCallback } from 'react'

import { useShallow } from 'zustand/react/shallow'

import { FloatingBottomBar } from '#ui/layout/floating-bottom-bar'

import { useUndoManager } from '../undo-context.js'
import { useEditorCanvasStore } from './editor-canvas-context.js'

export function CanvasFloatingBar() {
  const {
    tool,
    spaceDragActive,
    zoom,
    setTool,
    zoomIn,
    zoomOut,
    zoomTo100,
    resetView,
    fitToContent,
  } = useEditorCanvasStore(
    useShallow((s) => ({
      tool: s.tool,
      spaceDragActive: s.spaceDragActive,
      zoom: s.zoom,
      setTool: s.setTool,
      zoomIn: s.zoomIn,
      zoomOut: s.zoomOut,
      zoomTo100: s.zoomTo100,
      resetView: s.resetView,
      fitToContent: s.fitToContent,
    })),
  )

  const { undo, redo, canUndo, canRedo } = useUndoManager()

  const onResetView = useCallback(() => {
    resetView()
  }, [resetView])

  return (
    <FloatingBottomBar
      tool={spaceDragActive ? 'hand' : tool}
      onToolChange={setTool}
      canUndo={canUndo}
      canRedo={canRedo}
      onUndo={undo}
      onRedo={redo}
      zoom={zoom}
      onZoomIn={zoomIn}
      onZoomOut={zoomOut}
      onZoomTo100={zoomTo100}
      onZoomToFit={fitToContent}
      onResetView={onResetView}
    />
  )
}
