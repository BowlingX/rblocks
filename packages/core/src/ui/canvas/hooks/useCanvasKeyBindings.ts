'use client'

import type React from 'react'
import { useEffect, useRef } from 'react'

import { isEditingText } from '#utils/is-editing-text.js'

import type { CanvasControls } from '../infinite-canvas.js'

type Tool = 'select' | 'hand'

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

interface KeyBindingContext {
  optionsRef: React.RefObject<UseCanvasKeyBindingsOptions>
  canvasRef: React.RefObject<HTMLElement | null>
  getControls: () => CanvasControls | null
  isPointerOverCanvas: () => boolean
}

const TOOL_KEYS: Record<string, Tool | undefined> = {
  v: 'select',
  h: 'hand',
}

const ZOOM_ACTIONS: Record<
  string,
  ((controls: CanvasControls) => void) | undefined
> = {
  '=': (controls) => controls.zoomIn(),
  '+': (controls) => controls.zoomIn(),
  '-': (controls) => controls.zoomOut(),
  '0': (controls) => controls.zoomTo(1),
  '1': (controls) => controls.fitToContent(),
}

function isCanvasFocus(ctx: KeyBindingContext, active: Element | null) {
  const { isAuxiliaryCanvasElement } = ctx.optionsRef.current
  return (
    !active ||
    active === document.body ||
    ctx.canvasRef.current?.contains(active) ||
    isAuxiliaryCanvasElement?.(active)
  )
}

function shouldBeginSpaceHold(ctx: KeyBindingContext, active: Element | null) {
  const { tool } = ctx.optionsRef.current
  if (tool !== 'select' || isEditingText()) return false
  return Boolean(ctx.isPointerOverCanvas() || isCanvasFocus(ctx, active))
}

function activateSpaceHold(ctx: KeyBindingContext, active: Element | null) {
  if (active instanceof HTMLElement) active.blur()
  ctx.getControls()?.setDragModeEnabled(true)
  ctx.optionsRef.current.onSpaceHoldChange?.(true)
}

function beginSpaceHold(ctx: KeyBindingContext, e: KeyboardEvent) {
  const active = document.activeElement
  if (!shouldBeginSpaceHold(ctx, active)) return
  e.preventDefault()
  activateSpaceHold(ctx, active)
}

function isPlainKeystroke(e: KeyboardEvent) {
  return !e.metaKey && !e.ctrlKey && !e.altKey && !isEditingText()
}

function handleToolShortcut(ctx: KeyBindingContext, e: KeyboardEvent) {
  if (!isPlainKeystroke(e)) return
  const nextTool = TOOL_KEYS[e.key]
  if (nextTool) ctx.optionsRef.current.onToolChange?.(nextTool)
}

function handleUndoRedo(ctx: KeyBindingContext, e: KeyboardEvent) {
  const { onUndo, onRedo } = ctx.optionsRef.current
  if (e.key !== 'z' || isEditingText()) return
  e.preventDefault()
  if (e.shiftKey) {
    onRedo?.()
  } else {
    onUndo?.()
  }
}

function handleZoomShortcut(ctx: KeyBindingContext, e: KeyboardEvent) {
  const action = ZOOM_ACTIONS[e.key]
  if (!action) return
  e.preventDefault()
  const controls = ctx.getControls()
  if (controls) action(controls)
}

function isBindingActive(ctx: KeyBindingContext) {
  const { isActive } = ctx.optionsRef.current
  return !isActive || isActive()
}

function handleCommandShortcuts(ctx: KeyBindingContext, e: KeyboardEvent) {
  if (!e.metaKey && !e.ctrlKey) return
  handleUndoRedo(ctx, e)
  handleZoomShortcut(ctx, e)
}

function handleKeydown(ctx: KeyBindingContext, e: KeyboardEvent) {
  if (!isBindingActive(ctx)) return
  if (e.code === 'Space' && !e.repeat) beginSpaceHold(ctx, e)
  handleToolShortcut(ctx, e)
  handleCommandShortcuts(ctx, e)
}

function handleKeyup(ctx: KeyBindingContext, e: KeyboardEvent) {
  const { tool, onSpaceHoldChange } = ctx.optionsRef.current
  if (e.code !== 'Space' || tool !== 'select') return
  ctx.getControls()?.setDragModeEnabled(false)
  onSpaceHoldChange?.(false)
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

    let pointerOverCanvas = false
    const ctx: KeyBindingContext = {
      optionsRef,
      canvasRef,
      getControls: () => controlsRef.current,
      isPointerOverCanvas: () => pointerOverCanvas,
    }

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

    window.addEventListener('keydown', (e) => handleKeydown(ctx, e), {
      signal,
    })
    window.addEventListener('keyup', (e) => handleKeyup(ctx, e), { signal })

    return () => controller.abort()
  }, [canvasRef, controlsRef])
}
