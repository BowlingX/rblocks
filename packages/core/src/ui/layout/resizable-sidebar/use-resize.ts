'use client'

import type React from 'react'
import { useCallback, useRef, useState } from 'react'

/** Width of the collapsed sidebar in pixels */
const COLLAPSED_WIDTH = 12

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

/**
 * Apply rubber band resistance with progressive diminishing returns.
 * Uses formula: x / (1 + kx) which never fully stops but gets progressively harder.
 */
function rubberBand(overdrag: number, scale: number, coefficient: number) {
  const normalized = overdrag / scale
  const damped = normalized / (1 + normalized * coefficient)
  return damped * scale
}

/**
 * Apply rubber band resistance when dragging below minWidth (closing).
 */
function applyCloseResistance(
  rawWidth: number,
  minWidth: number,
  collapsedWidth: number,
) {
  if (rawWidth >= minWidth) {
    return rawWidth
  }

  const overDrag = minWidth - rawWidth
  const resistedOverDrag = rubberBand(
    overDrag,
    RUBBER_BAND_SCALE,
    RUBBER_BAND_COEFFICIENT,
  )
  const resistedWidth = minWidth - resistedOverDrag

  return Math.max(collapsedWidth, resistedWidth)
}

/**
 * Apply rubber band resistance when dragging above maxWidth.
 */
function applyExpandResistance(rawWidth: number, maxWidth: number) {
  if (rawWidth <= maxWidth) {
    return rawWidth
  }

  const overDrag = rawWidth - maxWidth
  const resistedOverDrag = rubberBand(
    overDrag,
    RUBBER_BAND_SCALE,
    RUBBER_BAND_COEFFICIENT,
  )

  return maxWidth + resistedOverDrag
}

interface SnapTarget {
  collapsed: boolean
  width: number
}

function snapAfterDragFromCollapsed(
  rawWidth: number,
  minWidth: number,
  maxWidth: number,
): SnapTarget {
  const expandThreshold = minWidth * EXPAND_SNAP_RATIO
  if (rawWidth < expandThreshold) {
    return { collapsed: true, width: COLLAPSED_WIDTH }
  }
  return {
    collapsed: false,
    width: rawWidth < minWidth ? minWidth : maxWidth,
  }
}

interface UseResizeOptions {
  /** Initial width */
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
  /** Callback when collapsed state changes */
  onCollapsedChange?: (collapsed: boolean) => void
}

export function useResize({
  defaultWidth = 280,
  minWidth = defaultWidth,
  maxWidth = 400,
  width: controlledWidth,
  onWidthChange,
  position = 'left',
  collapsed: controlledCollapsed,
  onCollapsedChange,
}: UseResizeOptions = {}) {
  const [internalWidth, setInternalWidth] = useState(defaultWidth)
  const [internalCollapsed, setInternalCollapsed] = useState(false)
  const [isResizing, setIsResizing] = useState(false)
  const startXRef = useRef(0)
  const startWidthRef = useRef(0)
  const previousWidthRef = useRef(defaultWidth)
  const rawWidthRef = useRef(0)

  const width = controlledWidth ?? internalWidth
  const isCollapsed = controlledCollapsed ?? internalCollapsed

  const setWidth = useCallback(
    (newWidth: number) => {
      if (onWidthChange) {
        onWidthChange(newWidth)
      } else {
        setInternalWidth(newWidth)
      }
    },
    [onWidthChange],
  )

  const setCollapsed = useCallback(
    (collapsed: boolean) => {
      if (onCollapsedChange) {
        onCollapsedChange(collapsed)
      } else {
        setInternalCollapsed(collapsed)
      }
    },
    [onCollapsedChange],
  )

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault()
      startXRef.current = e.clientX
      startWidthRef.current = isCollapsed ? COLLAPSED_WIDTH : width
      rawWidthRef.current = startWidthRef.current

      // Track if this is a click (minimal movement) vs drag
      let hasDragged = false
      // Track if we started from collapsed state
      const startedCollapsed = isCollapsed

      const controller = new AbortController()

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const delta = moveEvent.clientX - startXRef.current
        const absDelta = Math.abs(delta)

        if (absDelta > CLICK_THRESHOLD && !hasDragged) {
          hasDragged = true
          setIsResizing(true)

          // If starting from collapsed, clear collapsed state so content can show
          if (startedCollapsed) {
            setCollapsed(false)
          }
        }

        if (!hasDragged) return

        // For left sidebar, moving handle right increases width
        // For right sidebar, moving handle left increases width
        const rawWidth =
          position === 'left'
            ? startWidthRef.current + delta
            : startWidthRef.current - delta

        rawWidthRef.current = rawWidth

        let displayWidth: number
        if (startedCollapsed) {
          // When dragging from collapsed:
          // - Below maxWidth: direct movement (clamped to COLLAPSED_WIDTH)
          // - Above maxWidth: rubber band resistance
          if (rawWidth <= maxWidth) {
            displayWidth = Math.max(
              COLLAPSED_WIDTH,
              Math.min(maxWidth, rawWidth),
            )
          } else {
            displayWidth = applyExpandResistance(rawWidth, maxWidth)
          }
        } else if (rawWidth < minWidth) {
          displayWidth = applyCloseResistance(
            rawWidth,
            minWidth,
            COLLAPSED_WIDTH,
          )
        } else if (rawWidth > maxWidth) {
          // Above maxWidth: rubber band resistance (expanding)
          displayWidth = applyExpandResistance(rawWidth, maxWidth)
        } else {
          // Between minWidth and maxWidth: direct movement
          displayWidth = rawWidth
        }
        setWidth(displayWidth)
      }

      const handlePointerUp = () => {
        setIsResizing(false)
        controller.abort()

        const currentRawWidth = rawWidthRef.current

        if (startedCollapsed && !hasDragged) {
          // Click on collapsed sidebar - expand with animation
          setCollapsed(false)
          setWidth(minWidth)
          return
        }

        if (startedCollapsed) {
          const snap = snapAfterDragFromCollapsed(
            currentRawWidth,
            minWidth,
            maxWidth,
          )
          setCollapsed(snap.collapsed)
          setWidth(snap.width)
          return
        }

        if (currentRawWidth < minWidth) {
          // Drag past minWidth: collapse if past threshold, else spring back
          if (minWidth - currentRawWidth >= SNAP_THRESHOLD) {
            setCollapsed(true)
          }
          setWidth(minWidth)
          return
        }

        if (currentRawWidth > maxWidth) {
          setWidth(maxWidth)
        }
      }

      document.addEventListener('pointermove', handlePointerMove, {
        signal: controller.signal,
      })
      document.addEventListener('pointerup', handlePointerUp, {
        signal: controller.signal,
      })
    },
    [width, minWidth, maxWidth, setWidth, position, isCollapsed, setCollapsed],
  )

  const handleDoubleClick = useCallback(() => {
    if (isCollapsed) {
      // If collapsed, expand to previous width
      setCollapsed(false)
      return
    }

    if (width === maxWidth) {
      // If at max, restore to previous width or default
      setWidth(
        previousWidthRef.current === maxWidth
          ? defaultWidth
          : previousWidthRef.current,
      )
    } else {
      // Store current width and expand to max
      previousWidthRef.current = width
      setWidth(maxWidth)
    }
  }, [width, maxWidth, defaultWidth, setWidth, isCollapsed, setCollapsed])

  const handleKeyDown = useCallback(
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
      setWidth(Math.min(maxWidth, Math.max(minWidth, next)))
    },
    [width, minWidth, maxWidth, position, isCollapsed, setWidth, setCollapsed],
  )

  const displayWidth = isCollapsed ? COLLAPSED_WIDTH : width

  return {
    width: displayWidth,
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
