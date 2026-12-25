'use client'

import type React from 'react'
import { useCallback, useRef, useState } from 'react'

import { clamp } from '#ui/canvas/geometry.js'

/** Side of the layout the resized element sits on; its opposite edge moves. */
export type ResizeSide = 'left' | 'right' | 'bottom'

/** How far past minSize (in "virtual" pixels) to trigger snap-to-collapse */
const SNAP_THRESHOLD = 80

/** Movement threshold to distinguish click from drag (in pixels) */
const CLICK_THRESHOLD = 5

/** Size threshold to snap open when dragging from collapsed (percentage of minSize) */
const EXPAND_SNAP_RATIO = 0.5

/** Resistance coefficient - higher = more resistance */
const RUBBER_BAND_COEFFICIENT = 0.75

/** Reference distance for normalizing the rubber band curve */
const RUBBER_BAND_SCALE = 65

/** Size change per arrow key press (in pixels) */
const KEYBOARD_STEP = 10

const DIRECTIONS = {
  left: {
    coordinate: 'clientX',
    sign: 1,
    grow: 'ArrowRight',
    shrink: 'ArrowLeft',
  },
  right: {
    coordinate: 'clientX',
    sign: -1,
    grow: 'ArrowLeft',
    shrink: 'ArrowRight',
  },
  bottom: {
    coordinate: 'clientY',
    sign: -1,
    grow: 'ArrowUp',
    shrink: 'ArrowDown',
  },
} as const

function keyboardResizeDirection(key: string, position: ResizeSide) {
  const { grow, shrink } = DIRECTIONS[position]
  if (key === grow) return 1
  return key === shrink ? -1 : 0
}

/** Progressive resistance via x / (1 + kx): never fully stops, gets harder. */
function rubberBand(overdrag: number) {
  const normalized = overdrag / RUBBER_BAND_SCALE
  const damped = normalized / (1 + normalized * RUBBER_BAND_COEFFICIENT)
  return damped * RUBBER_BAND_SCALE
}

/** Rubber band resistance when dragging above maxSize. */
function applyExpandResistance(rawSize: number, maxSize: number) {
  if (rawSize <= maxSize) return rawSize
  return maxSize + rubberBand(rawSize - maxSize)
}

interface SizeBounds {
  minSize: number
  maxSize: number
  collapsedSize: number
}

function collapsedDragSize(
  rawSize: number,
  { maxSize, collapsedSize }: SizeBounds,
) {
  return applyExpandResistance(Math.max(rawSize, collapsedSize), maxSize)
}

/** Rubber band resistance below minSize (closing) and above maxSize. */
function openDragSize(
  rawSize: number,
  { minSize, maxSize, collapsedSize }: SizeBounds,
) {
  if (rawSize >= minSize) return applyExpandResistance(rawSize, maxSize)
  return Math.max(collapsedSize, minSize - rubberBand(minSize - rawSize))
}

interface SnapTarget {
  collapsed?: boolean
  size?: number
}

function snapFromCollapsed(
  rawSize: number,
  { minSize, maxSize }: SizeBounds,
  hasDragged: boolean,
): SnapTarget {
  // A click (no drag) on the collapsed element expands it
  if (!hasDragged) return { collapsed: false, size: minSize }
  if (rawSize < minSize * EXPAND_SNAP_RATIO) {
    return { collapsed: true, size: minSize }
  }
  return { collapsed: false, size: clamp(rawSize, minSize, maxSize) }
}

/** Past minSize: collapse beyond the threshold, else spring back */
function snapFromOpen(
  rawSize: number,
  { minSize, maxSize }: SizeBounds,
): SnapTarget {
  if (rawSize < minSize) {
    const collapse = minSize - rawSize >= SNAP_THRESHOLD
    return collapse ? { collapsed: true, size: minSize } : { size: minSize }
  }
  return rawSize > maxSize ? { size: maxSize } : {}
}

const DRAG_FROM_COLLAPSED = {
  dragSize: collapsedDragSize,
  snap: snapFromCollapsed,
}

const DRAG_FROM_OPEN: typeof DRAG_FROM_COLLAPSED = {
  dragSize: openDragSize,
  snap: snapFromOpen,
}

interface UseResizeOptions {
  /** Size until the user resizes the element */
  defaultSize?: number
  /** Minimum size constraint */
  minSize?: number
  /** Maximum size constraint */
  maxSize?: number
  /** Controlled size */
  size?: number
  /** Callback when size changes */
  onSizeChange?: (size: number) => void
  /** Side of the layout the element sits on */
  position?: ResizeSide
  /** Size while collapsed */
  collapsedSize?: number
  /** Controlled collapsed state */
  collapsed?: boolean
  /** Collapsed state until the user collapses or expands the element */
  defaultCollapsed?: boolean
  /** Callback when collapsed state changes */
  onCollapsedChange?: (collapsed: boolean) => void
}

interface ResizeState extends SizeBounds {
  size: number
  isCollapsed: boolean
  position: ResizeSide
  setSize: (size: number) => void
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
  const { size, isCollapsed, minSize, maxSize, collapsedSize } = state
  const { position, setSize, setCollapsed } = state
  const dragRef = useRef({ start: 0, startSize: 0, rawSize: 0 })

  return useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault()
      const { coordinate, sign } = DIRECTIONS[position]
      const drag = dragRef.current
      drag.start = e[coordinate]
      drag.startSize = isCollapsed ? collapsedSize : size
      drag.rawSize = drag.startSize

      let hasDragged = false
      const startedCollapsed = isCollapsed
      const start = startedCollapsed ? DRAG_FROM_COLLAPSED : DRAG_FROM_OPEN
      const bounds = { minSize, maxSize, collapsedSize }
      const controller = new AbortController()
      const { signal } = controller

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const delta = sign * (moveEvent[coordinate] - drag.start)
        if (!hasDragged) {
          if (Math.abs(delta) <= CLICK_THRESHOLD) return
          hasDragged = true
          setIsResizing(true)
          if (startedCollapsed) setCollapsed(false)
        }
        drag.rawSize = drag.startSize + delta
        setSize(start.dragSize(drag.rawSize, bounds))
      }

      const handlePointerUp = () => {
        setIsResizing(false)
        controller.abort()
        const snap = start.snap(drag.rawSize, bounds, hasDragged)
        if (snap.collapsed !== undefined) setCollapsed(snap.collapsed)
        if (snap.size !== undefined) setSize(snap.size)
      }

      document.addEventListener('pointermove', handlePointerMove, { signal })
      document.addEventListener('pointerup', handlePointerUp, { signal })
    },
    [
      size,
      minSize,
      maxSize,
      collapsedSize,
      setSize,
      position,
      isCollapsed,
      setCollapsed,
      setIsResizing,
    ],
  )
}

function useDoubleClickResize(state: ResizeState, defaultSize: number) {
  const { size, isCollapsed, maxSize, setSize, setCollapsed } = state
  const previousSizeRef = useRef(defaultSize)

  return useCallback(() => {
    if (isCollapsed) {
      setCollapsed(false)
      return
    }

    // Toggle between max and the remembered size
    if (size === maxSize) {
      setSize(
        previousSizeRef.current === maxSize
          ? defaultSize
          : previousSizeRef.current,
      )
    } else {
      previousSizeRef.current = size
      setSize(maxSize)
    }
  }, [size, maxSize, defaultSize, setSize, isCollapsed, setCollapsed])
}

function useKeyboardResize(state: ResizeState) {
  const { size, isCollapsed, minSize, maxSize, position } = state
  const { setSize, setCollapsed } = state

  return useCallback(
    (e: React.KeyboardEvent) => {
      const direction = keyboardResizeDirection(e.key, position)
      if (direction === 0) return
      e.preventDefault()
      if (isCollapsed) {
        if (direction > 0) {
          setCollapsed(false)
          setSize(minSize)
        }
        return
      }
      const next = size + direction * KEYBOARD_STEP
      setSize(clamp(next, minSize, maxSize))
    },
    [size, minSize, maxSize, position, isCollapsed, setSize, setCollapsed],
  )
}

export function useResize({
  defaultSize = 280,
  minSize = defaultSize,
  maxSize = 400,
  size: controlledSize,
  onSizeChange,
  position = 'left',
  collapsedSize = 0,
  collapsed: controlledCollapsed,
  defaultCollapsed = false,
  onCollapsedChange,
}: UseResizeOptions = {}) {
  const [storedSize, setSize] = useControllableState(
    controlledSize,
    defaultSize,
    onSizeChange,
  )
  const [isCollapsed, setCollapsed] = useControllableState(
    controlledCollapsed,
    defaultCollapsed,
    onCollapsedChange,
  )
  const [isResizing, setIsResizing] = useState(false)

  const size = isResizing ? storedSize : Math.min(storedSize, maxSize)
  const state = {
    size,
    isCollapsed,
    minSize,
    maxSize,
    collapsedSize,
    position,
    setSize,
    setCollapsed,
  }
  const handlePointerDown = usePointerResize(state, setIsResizing)
  const handleDoubleClick = useDoubleClickResize(state, defaultSize)
  const handleKeyDown = useKeyboardResize(state)

  return {
    size: isCollapsed ? collapsedSize : size,
    isResizing,
    isCollapsed,
    handleProps: {
      onPointerDown: handlePointerDown,
      onDoubleClick: handleDoubleClick,
      onKeyDown: handleKeyDown,
      style: {
        cursor: position === 'bottom' ? 'row-resize' : 'col-resize',
        touchAction: 'none',
      },
    },
  }
}
