'use client'

import type React from 'react'
import { useEffect, useRef } from 'react'
import type { CanvasControls } from '../infinite-canvas'

type Tool = 'select' | 'hand'

function isEditingText() {
  const el = document.activeElement
  if (!el || !(el instanceof HTMLElement)) return false
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el.closest('[contenteditable="true"]') != null
  )
}

interface UseCanvasKeyBindingsOptions {
  controlsRef: React.RefObject<CanvasControls | null>
  tool: Tool
  canvasRef: React.RefObject<HTMLElement | null>
  /** Called when space-hold drag starts/stops (for visual feedback). */
  onSpaceHoldChange?: (active: boolean) => void
  /** Called when a tool keyboard shortcut is pressed (e.g. V, H). */
  onToolChange?: (tool: Tool) => void
  /** Called when Cmd/Ctrl+Z is pressed. */
  onUndo?: () => void
  /** Called when Cmd/Ctrl+Shift+Z is pressed. */
  onRedo?: () => void
}

export function useCanvasKeyBindings({
  controlsRef,
  tool,
  canvasRef,
  onSpaceHoldChange,
  onToolChange,
  onUndo,
  onRedo,
}: UseCanvasKeyBindingsOptions) {
  const toolRef = useRef(tool)
  toolRef.current = tool
  const onSpaceHoldChangeRef = useRef(onSpaceHoldChange)
  onSpaceHoldChangeRef.current = onSpaceHoldChange
  const onToolChangeRef = useRef(onToolChange)
  onToolChangeRef.current = onToolChange
  const onUndoRef = useRef(onUndo)
  onUndoRef.current = onUndo
  const onRedoRef = useRef(onRedo)
  onRedoRef.current = onRedo

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    const getControls = () => controlsRef.current

    // Track whether the pointer is over the canvas
    let pointerOverCanvas = false

    canvasRef.current?.addEventListener(
      'pointerenter',
      () => {
        pointerOverCanvas = true
      },
      { signal },
    )
    canvasRef.current?.addEventListener(
      'pointerleave',
      () => {
        pointerOverCanvas = false
      },
      { signal },
    )

    // Space hold: enable drag mode temporarily (only when tool is 'select')
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'Space' && !e.repeat) {
          // Only activate drag mode when using the select tool
          if (toolRef.current !== 'select') return
          if (isEditingText()) return

          // Allow if pointer is over the canvas OR focus is inside the canvas
          const active = document.activeElement
          const focusInCanvas =
            !active ||
            active === document.body ||
            canvasRef.current?.contains(active)

          if (!pointerOverCanvas && !focusInCanvas) return

          e.preventDefault()

          if (active instanceof HTMLElement) {
            active.blur()
          }
          getControls()?.setDragModeEnabled(true)
          onSpaceHoldChangeRef.current?.(true)
        }

        // Tool shortcuts (no modifier)
        if (!e.metaKey && !e.ctrlKey && !e.altKey && !isEditingText()) {
          switch (e.key) {
            case 'v':
              onToolChangeRef.current?.('select')
              break
            case 'h':
              onToolChangeRef.current?.('hand')
              break
          }
        }

        // Cmd/Ctrl shortcuts
        if (e.metaKey || e.ctrlKey) {
          // Undo/Redo (skip when editing text — let contenteditable handle it)
          if (e.key === 'z' && !isEditingText()) {
            e.preventDefault()
            if (e.shiftKey) {
              onRedoRef.current?.()
            } else {
              onUndoRef.current?.()
            }
          }

          // Zoom shortcuts
          const controls = getControls()
          switch (e.key) {
            case '=':
            case '+':
              e.preventDefault()
              controls?.zoomIn()
              break
            case '-':
              e.preventDefault()
              controls?.zoomOut()
              break
            case '0':
              e.preventDefault()
              controls?.zoomTo(1)
              break
            case '1':
              e.preventDefault()
              controls?.fitToContent()
              break
          }
        }
      },
      { signal },
    )

    window.addEventListener(
      'keyup',
      (e) => {
        if (e.code === 'Space') {
          // Only release if we're in select mode (space-hold drag)
          if (toolRef.current === 'select') {
            getControls()?.setDragModeEnabled(false)
            onSpaceHoldChangeRef.current?.(false)
          }
        }
      },
      { signal },
    )

    return () => controller.abort()
  }, [canvasRef, controlsRef])
}
