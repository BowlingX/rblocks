'use client'

import type React from 'react'
import { useCallback, useRef, useState } from 'react'

import { clamp } from '#ui/canvas/geometry.js'

/** Width of the collapsed sidebar in pixels */
export const COLLAPSED_WIDTH = 12

/** How far past minWidth (in "virtual" pixels) to trigger snap-to-collapse */
const SNAP_THRESHOLD = 80

/** Movement threshold to distinguish click from drag (in pixels) */
const CLICK_THRESHOLD = 5

/** Width threshold to snap open when dragging from collapsed (percentage of minWidth) */
const EXPAND_SNAP_RATIO = 0.5

/** Resistance coefficient - higher = more resistance */
const RUBBER_BAND_COEFFICIENT = 0.75

/** Reference distance for normalizing the rubber band curve */
const RUBBER_BAND_SCALE = 65

/** Width change per arrow key press (in pixels) */
const KEYBOARD_STEP = 10

const ARROW_DIRECTIONS: Record<string, 1 | -1> = {
  ArrowRight: 1,
  ArrowLeft: -1,
}

function keyboardResizeDirection(key: string, position: 'left' | 'right') {
  const toward = ARROW_DIRECTIONS[key] ?? 0
  return position === 'left' ? toward : -toward
}

/** Progressive resistance via x / (1 + kx): never fully stops, gets harder. */
function rubberBand(overdrag: number) {
  const normalized = overdrag / RUBBER_BAND_SCALE
  const damped = normalized / (1 + normalized * RUBBER_BAND_COEFFICIENT)
  return damped * RUBBER_BAND_SCALE
}

/** Rubber band resistance when dragging above maxWidth. */
function applyExpandResistance(rawWidth: number, maxWidth: number) {
  if (rawWidth <= maxWidth) return rawWidth
  return maxWidth + rubberBand(rawWidth - maxWidth)
}

interface WidthBounds {
  minWidth: number
  maxWidth: number
}

function collapsedDragWidth(rawWidth: number, { maxWidth }: WidthBounds) {
  return rawWidth <= maxWidth
    ? clamp(rawWidth, COLLAPSED_WIDTH, maxWidth)
    : applyExpandResistance(rawWidth, maxWidth)
}

/** Rubber band resistance below minWidth (closing) and above maxWidth. */
function openDragWidth(rawWidth: number, { minWidth, maxWidth }: WidthBounds) {
  if (rawWidth >= minWidth) return applyExpandResistance(rawWidth, maxWidth)
  return Math.max(COLLAPSED_WIDTH, minWidth - rubberBand(minWidth - rawWidth))
}

interface SnapTarget {
  collapsed?: boolean
  width?: number
}

function snapFromCollapsed(
  rawWidth: number,
  { minWidth, maxWidth }: WidthBounds,
  hasDragged: boolean,
): SnapTarget {
  // A click (no drag) on the collapsed sidebar expands it
  if (!hasDragged) return { collapsed: false, width: minWidth }
  if (rawWidth < minWidth * EXPAND_SNAP_RATIO) {
    return { collapsed: true, width: COLLAPSED_WIDTH }
  }
  return { collapsed: false, width: rawWidth < minWidth ? minWidth : maxWidth }
}

/** Past minWidth: collapse beyond the threshold, else spring back */
function snapFromOpen(
  rawWidth: number,
  { minWidth, maxWidth }: WidthBounds,
): SnapTarget {
  if (rawWidth < minWidth) {
    const collapse = minWidth - rawWidth >= SNAP_THRESHOLD
    return collapse ? { collapsed: true, width: minWidth } : { width: minWidth }
  }
  return rawWidth > maxWidth ? { width: maxWidth } : {}
}

const DRAG_FROM_COLLAPSED = {
  dragWidth: collapsedDragWidth,
  snap: snapFromCollapsed,
}

const DRAG_FROM_OPEN: typeof DRAG_FROM_COLLAPSED = {
  dragWidth: openDragWidth,
  snap: snapFromOpen,
}

interface UseResizeOptions {
  /** Width until the user resizes the sidebar */
  defaultWidth?: number
  /** Minimum width constraint */
  minWidth?: number
  /** Maximum width constraint */
  maxWidth?: number
  /** Controlled width */
  width?: number
  /** Callback when width changes */
  onWidthChange?: (width: number) => void
  /** Position of the sidebar (affects resize direction) */
  position?: 'left' | 'right'
  /** Controlled collapsed state */
  collapsed?: boolean
  /** Collapsed state until the user collapses or expands the sidebar */
  defaultCollapsed?: boolean
  /** Callback when collapsed state changes */
  onCollapsedChange?: (collapsed: boolean) => void
}

interface ResizeState extends WidthBounds {
  width: number
  isCollapsed: boolean
  position: 'left' | 'right'
  setWidth: (width: number) => void
  setCollapsed: (collapsed: boolean) => void
}

function useControllableState<T>(
  controlled: T | undefined,
  fallback: T,
  onChange: ((value: T) => void) | undefined,
) {
  const [internal, setInternal] = useState<T>()
  const setValue = useCallback(
    (value: T) => (onChange ?? setInternal)(value),
    [onChange],
  )
  return [controlled ?? internal ?? fallback, setValue] as const
}

function usePointerResize(
  state: ResizeState,
  setIsResizing: (resizing: boolean) => void,
) {
  const { width, isCollapsed, minWidth, maxWidth, position } = state
  const { setWidth, setCollapsed } = state
  const dragRef = useRef({ startX: 0, startWidth: 0, rawWidth: 0 })

  return useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault()
      const drag = dragRef.current
      drag.startX = e.clientX
      drag.startWidth = isCollapsed ? COLLAPSED_WIDTH : width
      drag.rawWidth = drag.startWidth

      let hasDragged = false
      const startedCollapsed = isCollapsed
      const start = startedCollapsed ? DRAG_FROM_COLLAPSED : DRAG_FROM_OPEN
      const bounds = { minWidth, maxWidth }
      const controller = new AbortController()
      const { signal } = controller

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const delta = moveEvent.clientX - drag.startX
        if (Math.abs(delta) > CLICK_THRESHOLD && !hasDragged) {
          hasDragged = true
          setIsResizing(true)
          if (startedCollapsed) setCollapsed(false)
        }
        if (!hasDragged) return
        drag.rawWidth = drag.startWidth + (position === 'left' ? delta : -delta)
        setWidth(start.dragWidth(drag.rawWidth, bounds))
      }

      const handlePointerUp = () => {
        setIsResizing(false)
        controller.abort()
        const snap = start.snap(drag.rawWidth, bounds, hasDragged)
        if (snap.collapsed !== undefined) setCollapsed(snap.collapsed)
        if (snap.width !== undefined) setWidth(snap.width)
      }

      document.addEventListener('pointermove', handlePointerMove, { signal })
      document.addEventListener('pointerup', handlePointerUp, { signal })
    },
    [
      width,
      minWidth,
      maxWidth,
      setWidth,
      position,
      isCollapsed,
      setCollapsed,
      setIsResizing,
    ],
  )
}

function useDoubleClickResize(state: ResizeState, defaultWidth: number) {
  const { width, isCollapsed, maxWidth, setWidth, setCollapsed } = state
  const previousWidthRef = useRef(defaultWidth)

  return useCallback(() => {
    if (isCollapsed) {
      setCollapsed(false)
      return
    }

    // Toggle between max and the remembered width
    if (width === maxWidth) {
      setWidth(
        previousWidthRef.current === maxWidth
          ? defaultWidth
          : previousWidthRef.current,
      )
    } else {
      previousWidthRef.current = width
      setWidth(maxWidth)
    }
  }, [width, maxWidth, defaultWidth, setWidth, isCollapsed, setCollapsed])
}

function useKeyboardResize(state: ResizeState) {
  const { width, isCollapsed, minWidth, maxWidth, position } = state
  const { setWidth, setCollapsed } = state

  return useCallback(
    (e: React.KeyboardEvent) => {
      const direction = keyboardResizeDirection(e.key, position)
      if (direction === 0) return
      e.preventDefault()
      if (isCollapsed) {
        if (direction > 0) {
          setCollapsed(false)
          setWidth(minWidth)
        }
        return
      }
      const next = width + direction * KEYBOARD_STEP
      setWidth(clamp(next, minWidth, maxWidth))
    },
    [width, minWidth, maxWidth, position, isCollapsed, setWidth, setCollapsed],
  )
}

export function useResize({
  defaultWidth = 280,
  minWidth = defaultWidth,
  maxWidth = 400,
  width: controlledWidth,
  onWidthChange,
  position = 'left',
  collapsed: controlledCollapsed,
  defaultCollapsed = false,
  onCollapsedChange,
}: UseResizeOptions = {}) {
  const [storedWidth, setWidth] = useControllableState(
    controlledWidth,
    defaultWidth,
    onWidthChange,
  )
  const [isCollapsed, setCollapsed] = useControllableState(
    controlledCollapsed,
    defaultCollapsed,
    onCollapsedChange,
  )
  const [isResizing, setIsResizing] = useState(false)

  const width = isResizing ? storedWidth : Math.min(storedWidth, maxWidth)
  const state = {
    width,
    isCollapsed,
    minWidth,
    maxWidth,
    position,
    setWidth,
    setCollapsed,
  }
  const handlePointerDown = usePointerResize(state, setIsResizing)
  const handleDoubleClick = useDoubleClickResize(state, defaultWidth)
  const handleKeyDown = useKeyboardResize(state)

  return {
    width: isCollapsed ? COLLAPSED_WIDTH : width,
    isResizing,
    isCollapsed,
    handleProps: {
      onPointerDown: handlePointerDown,
      onDoubleClick: handleDoubleClick,
      onKeyDown: handleKeyDown,
      style: {
        cursor: 'col-resize',
        touchAction: 'none',
      },
    },
  }
}
