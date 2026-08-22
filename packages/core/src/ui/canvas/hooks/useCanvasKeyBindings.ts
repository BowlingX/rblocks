'use client'

import type React from 'react'
import { useEffect, useRef } from 'react'

import type { CanvasControls } from '../infinite-canvas.js'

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
  /**
   * Gates every binding; return false to ignore key events, e.g. when
   * another canvas on the page should receive them. Defaults to active.
   */
  isActive?: () => boolean
  /** Extra elements treated as canvas focus targets for space-hold (e.g. overlay controls). */
  isAuxiliaryCanvasElement?: (element: Element) => boolean
  /** Called when space-hold drag starts/stops (for visual feedback). */
  onSpaceHoldChange?: (active: boolean) => void
  /** Called when a tool keyboard shortcut is pressed (e.g. V, H). */
  onToolChange?: (tool: Tool) => void
  /** Called when Cmd/Ctrl+Z is pressed. */
  onUndo?: () => void
  /** Called when Cmd/Ctrl+Shift+Z is pressed. */
  onRedo?: () => void
}

export function useCanvasKeyBindings(options: UseCanvasKeyBindingsOptions) {
  const { controlsRef, canvasRef } = options

  const optionsRef = useRef(options)
  useEffect(() => {
    optionsRef.current = options
  })

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    const getControls = () => controlsRef.current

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

    window.addEventListener(
      'keydown',
      (e) => {
        const {
          tool,
          isActive,
          isAuxiliaryCanvasElement,
          onSpaceHoldChange,
          onToolChange,
          onUndo,
          onRedo,
        } = optionsRef.current
        if (isActive && !isActive()) return

        if (e.code === 'Space' && !e.repeat) {
          if (tool !== 'select') return
          if (isEditingText()) return

          const active = document.activeElement
          const focusInCanvas =
            !active ||
            active === document.body ||
            canvasRef.current?.contains(active) ||
            isAuxiliaryCanvasElement?.(active)

          if (!pointerOverCanvas && !focusInCanvas) return

          e.preventDefault()

          if (active instanceof HTMLElement) {
            active.blur()
          }
          getControls()?.setDragModeEnabled(true)
          onSpaceHoldChange?.(true)
        }

        if (!e.metaKey && !e.ctrlKey && !e.altKey && !isEditingText()) {
          switch (e.key) {
            case 'v':
              onToolChange?.('select')
              break
            case 'h':
              onToolChange?.('hand')
              break
          }
        }

        if (e.metaKey || e.ctrlKey) {
          if (e.key === 'z' && !isEditingText()) {
            e.preventDefault()
            if (e.shiftKey) {
              onRedo?.()
            } else {
              onUndo?.()
            }
          }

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
        const { tool, onSpaceHoldChange } = optionsRef.current
        if (e.code === 'Space' && tool === 'select') {
          getControls()?.setDragModeEnabled(false)
          onSpaceHoldChange?.(false)
        }
      },
      { signal },
    )

    return () => controller.abort()
  }, [canvasRef, controlsRef])
}
