'use client'

import type React from 'react'
import { useEffect, useEffectEvent } from 'react'

import { isEditingText } from '#utils/is-editing-text.js'

import type { CanvasControls } from '../infinite-canvas.js'

interface UseCanvasSpaceHoldOptions {
  controlsRef: React.RefObject<CanvasControls | null>
  tool: 'select' | 'hand'
  canvasRef: React.RefObject<HTMLElement | null>
  /**
   * Gates the binding; return false to ignore key events, e.g. when
   * another canvas on the page should receive them. Defaults to active.
   */
  isActive?: () => boolean
  /** Extra elements treated as canvas focus targets (e.g. overlay controls). */
  isAuxiliaryCanvasElement?: (element: Element) => boolean
  /** Called when space-hold drag starts/stops (for visual feedback). */
  onSpaceHoldChange?: (active: boolean) => void
}

/** Whether focus rests on the page body, the canvas or one of its auxiliary elements. */
export function isCanvasFocus(
  canvas: HTMLElement | null,
  isAuxiliaryCanvasElement?: (element: Element) => boolean,
) {
  const active = document.activeElement
  return (
    !active ||
    active === document.body ||
    Boolean(canvas?.contains(active)) ||
    Boolean(isAuxiliaryCanvasElement?.(active))
  )
}

/** Pans the canvas while Space is held with the select tool active. */
export function useCanvasSpaceHold(options: UseCanvasSpaceHoldOptions) {
  const { controlsRef, canvasRef } = options

  const getOptions = useEffectEvent(() => options)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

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

    const shouldBegin = () => {
      const { tool, isActive, isAuxiliaryCanvasElement } = getOptions()
      if (tool !== 'select' || isEditingText()) return false
      if (isActive && !isActive()) return false
      return (
        pointerOverCanvas ||
        isCanvasFocus(canvasRef.current, isAuxiliaryCanvasElement)
      )
    }

    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code !== 'Space' || e.repeat || !shouldBegin()) return
        e.preventDefault()
        const active = document.activeElement
        if (active instanceof HTMLElement) active.blur()
        controlsRef.current?.setDragModeEnabled(true)
        getOptions().onSpaceHoldChange?.(true)
      },
      { signal },
    )
    window.addEventListener(
      'keyup',
      (e) => {
        if (e.code !== 'Space' || getOptions().tool !== 'select') return
        controlsRef.current?.setDragModeEnabled(false)
        getOptions().onSpaceHoldChange?.(false)
      },
      { signal },
    )

    return () => controller.abort()
  }, [canvasRef, controlsRef])
}
