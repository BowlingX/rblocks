'use client'

import { shortcuts, useShortcuts } from '#ui/shortcuts'

import { useUndoManager } from '../undo-context.js'
import { useEditorCanvasContext } from './editor-canvas-context.js'
import { useKeyBindingGate } from './use-key-binding-gate.js'

/** Tool, history and zoom shortcuts of one editor canvas; only the canvas that owns the keyboard reacts. */
export function useCanvasShortcuts(suspended: boolean) {
  const isActive = useKeyBindingGate(suspended)
  const { store } = useEditorCanvasContext()
  const { undo, redo } = useUndoManager()
  const canvas = store.getState
  const gated = (action: () => void) => () => (isActive() ? action() : false)

  useShortcuts(
    [
      {
        shortcut: shortcuts.selectTool,
        run: gated(() => canvas().setTool('select')),
      },
      {
        shortcut: shortcuts.handTool,
        run: gated(() => canvas().setTool('hand')),
      },
      { shortcut: shortcuts.undo, run: gated(undo) },
      { shortcut: shortcuts.redo, run: gated(redo) },
      { shortcut: shortcuts.zoomIn, run: gated(() => canvas().zoomIn()) },
      { shortcut: shortcuts.zoomOut, run: gated(() => canvas().zoomOut()) },
      {
        shortcut: shortcuts.zoomTo100,
        run: gated(() => canvas().zoomTo100()),
      },
      {
        shortcut: shortcuts.zoomToFit,
        run: gated(() => canvas().fitToContent()),
      },
    ],
    { enabled: !suspended },
  )
}
