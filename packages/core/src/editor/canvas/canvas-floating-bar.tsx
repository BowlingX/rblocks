'use client'

import { useCallback } from 'react'

import { useShallow } from 'zustand/react/shallow'

import { FloatingBottomBar } from '#ui/layout/floating-bottom-bar'
import { useResolvedColorScheme, useTheme } from '#ui/theme'

import { useUndoManager } from '../undo-context.js'
import { useEditorCanvasStore } from './editor-canvas-context.js'

function CanvasZoomReadout() {
  const zoom = useEditorCanvasStore((s) => s.zoom)
  return <>{zoom}%</>
}

export function CanvasFloatingBar() {
  const {
    tool,
    spaceDragActive,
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
      setTool: s.setTool,
      zoomIn: s.zoomIn,
      zoomOut: s.zoomOut,
      zoomTo100: s.zoomTo100,
      resetView: s.resetView,
      fitToContent: s.fitToContent,
    })),
  )

  const { undo, redo, canUndo, canRedo } = useUndoManager()
  const { setTheme } = useTheme()
  const scheme = useResolvedColorScheme()

  const onResetView = useCallback(() => {
    resetView()
  }, [resetView])

  const onDarkModeChange = useCallback(
    (darkMode: boolean) => {
      setTheme(darkMode ? 'dark' : 'light')
    },
    [setTheme],
  )

  return (
    <FloatingBottomBar
      tool={spaceDragActive ? 'hand' : tool}
      onToolChange={setTool}
      canUndo={canUndo}
      canRedo={canRedo}
      onUndo={undo}
      onRedo={redo}
      zoom={<CanvasZoomReadout />}
      onZoomIn={zoomIn}
      onZoomOut={zoomOut}
      onZoomTo100={zoomTo100}
      onZoomToFit={fitToContent}
      onResetView={onResetView}
      darkMode={scheme === 'dark'}
      onDarkModeChange={onDarkModeChange}
    />
  )
}
