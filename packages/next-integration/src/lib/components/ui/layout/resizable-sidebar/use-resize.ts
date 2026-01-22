'use client';

import type React from 'react';
import { useCallback, useRef, useState } from 'react';

/** Width of the collapsed sidebar in pixels */
const COLLAPSED_WIDTH = 12;

/** How far past minWidth (in "virtual" pixels) to trigger snap-to-collapse */
const SNAP_THRESHOLD = 80;

/** Movement threshold to distinguish click from drag (in pixels) */
const CLICK_THRESHOLD = 5;

/** Width threshold to snap open when dragging from collapsed (percentage of minWidth) */
const EXPAND_SNAP_RATIO = 0.5;

/** Resistance coefficient - higher = more resistance */
const RUBBER_BAND_COEFFICIENT = 0.75;

/** Reference distance for normalizing the rubber band curve */
const RUBBER_BAND_SCALE = 65;

/**
 * Apply rubber band resistance with progressive diminishing returns.
 * Uses formula: x / (1 + kx) which never fully stops but gets progressively harder.
 */
function rubberBand(
  overdrag: number,
  scale: number,
  coefficient: number,
): number {
  const normalized = overdrag / scale;
  const damped = normalized / (1 + normalized * coefficient);
  return damped * scale;
}

/**
 * Apply rubber band resistance when dragging below minWidth (closing).
 */
/**
 * Apply rubber band resistance when dragging below minWidth (closing).
 */
function applyCloseResistance(
  rawWidth: number,
  minWidth: number,
  collapsedWidth: number,
): number {
  if (rawWidth >= minWidth) {
    return rawWidth;
  }

  const overDrag = minWidth - rawWidth;
  const resistedOverDrag = rubberBand(
    overDrag,
    RUBBER_BAND_SCALE,
    RUBBER_BAND_COEFFICIENT,
  );
  const resistedWidth = minWidth - resistedOverDrag;

  return Math.max(collapsedWidth, resistedWidth);
}

/**
 * Apply rubber band resistance when dragging above maxWidth.
 */
function applyExpandResistance(rawWidth: number, maxWidth: number): number {
  if (rawWidth <= maxWidth) {
    return rawWidth;
  }

  const overDrag = rawWidth - maxWidth;
  const resistedOverDrag = rubberBand(
    overDrag,
    RUBBER_BAND_SCALE,
    RUBBER_BAND_COEFFICIENT,
  );

  return maxWidth + resistedOverDrag;
}

interface UseResizeOptions {
  /** Initial width */
  defaultWidth?: number;
  /** Minimum width constraint */
  minWidth?: number;
  /** Maximum width constraint */
  maxWidth?: number;
  /** Controlled width */
  width?: number;
  /** Callback when width changes */
  onWidthChange?: (width: number) => void;
  /** Position of the sidebar (affects resize direction) */
  position?: 'left' | 'right';
  /** Controlled collapsed state */
  collapsed?: boolean;
  /** Callback when collapsed state changes */
  onCollapsedChange?: (collapsed: boolean) => void;
}

interface UseResizeReturn {
  /** Current width */
  width: number;
  /** Whether currently resizing */
  isResizing: boolean;
  /** Whether the sidebar is collapsed */
  isCollapsed: boolean;
  /** Props to spread on the resize handle */
  handleProps: {
    onPointerDown: (e: React.PointerEvent) => void;
    onDoubleClick: () => void;
    style: React.CSSProperties;
  };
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
}: UseResizeOptions = {}): UseResizeReturn {
  const [internalWidth, setInternalWidth] = useState(defaultWidth);
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);
  const previousWidthRef = useRef(defaultWidth);
  const rawWidthRef = useRef(0);

  const width = controlledWidth ?? internalWidth;
  const isCollapsed = controlledCollapsed ?? internalCollapsed;

  const setWidth = useCallback(
    (newWidth: number) => {
      if (onWidthChange) {
        onWidthChange(newWidth);
      } else {
        setInternalWidth(newWidth);
      }
    },
    [onWidthChange],
  );

  const setCollapsed = useCallback(
    (collapsed: boolean) => {
      if (onCollapsedChange) {
        onCollapsedChange(collapsed);
      } else {
        setInternalCollapsed(collapsed);
      }
    },
    [onCollapsedChange],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      startXRef.current = e.clientX;
      startWidthRef.current = isCollapsed ? COLLAPSED_WIDTH : width;
      rawWidthRef.current = startWidthRef.current;

      // Track if this is a click (minimal movement) vs drag
      let hasDragged = false;
      // Track if we started from collapsed state
      const startedCollapsed = isCollapsed;

      const controller = new AbortController();

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const delta = moveEvent.clientX - startXRef.current;
        const absDelta = Math.abs(delta);

        // Determine if this counts as a drag
        if (absDelta > CLICK_THRESHOLD && !hasDragged) {
          hasDragged = true;
          setIsResizing(true);

          // If starting from collapsed, clear collapsed state so content can show
          if (startedCollapsed) {
            setCollapsed(false);
          }
        }

        if (!hasDragged) return;

        // For left sidebar, moving handle right increases width
        // For right sidebar, moving handle left increases width
        const rawWidth =
          position === 'left'
            ? startWidthRef.current + delta
            : startWidthRef.current - delta;

        // Store raw width for snap decision on release
        rawWidthRef.current = rawWidth;

        if (startedCollapsed) {
          // When dragging from collapsed:
          // - Below minWidth: direct movement
          // - Between minWidth and maxWidth: direct movement
          // - Above maxWidth: rubber band resistance
          let displayWidth: number;
          if (rawWidth <= maxWidth) {
            displayWidth = Math.max(
              COLLAPSED_WIDTH,
              Math.min(maxWidth, rawWidth),
            );
          } else {
            displayWidth = applyExpandResistance(rawWidth, maxWidth);
          }
          setWidth(displayWidth);
        } else {
          // Normal resize:
          // - Below minWidth: rubber band resistance (closing)
          // - Between minWidth and maxWidth: direct movement
          // - Above maxWidth: rubber band resistance (expanding)
          let displayWidth: number;
          if (rawWidth < minWidth) {
            displayWidth = applyCloseResistance(
              rawWidth,
              minWidth,
              COLLAPSED_WIDTH,
            );
          } else if (rawWidth > maxWidth) {
            displayWidth = applyExpandResistance(rawWidth, maxWidth);
          } else {
            displayWidth = rawWidth;
          }
          setWidth(displayWidth);
        }
      };

      const handlePointerUp = () => {
        setIsResizing(false);
        controller.abort();

        const currentRawWidth = rawWidthRef.current;

        // If started collapsed
        if (startedCollapsed) {
          // If didn't drag, treat as click - expand with animation
          if (!hasDragged) {
            setCollapsed(false);
            setWidth(minWidth);
          } else {
            // Dragged from collapsed - three snap zones:
            // 1. Below threshold: snap back to collapsed
            // 2. Between threshold and minWidth: snap to minWidth
            // 3. Above minWidth: snap to maxWidth (overcome the resistance)
            const expandThreshold = minWidth * EXPAND_SNAP_RATIO;

            if (currentRawWidth < expandThreshold) {
              // Snap back to collapsed
              setCollapsed(true);
              setWidth(COLLAPSED_WIDTH);
            } else if (currentRawWidth < minWidth) {
              // Snap to minWidth
              setCollapsed(false);
              setWidth(minWidth);
            } else {
              // Overcame minWidth - snap to maxWidth
              setCollapsed(false);
              setWidth(maxWidth);
            }
          }
        } else {
          // Normal snap logic for expanded state
          if (currentRawWidth < minWidth) {
            // Check if user dragged far enough past minWidth to trigger collapse
            const overDrag = minWidth - currentRawWidth;

            if (overDrag >= SNAP_THRESHOLD) {
              // Snap to collapsed
              setCollapsed(true);
              setWidth(minWidth); // Reset width for when expanded again
            } else {
              // Spring back to minWidth
              setWidth(minWidth);
            }
          } else if (currentRawWidth > maxWidth) {
            // Spring back to maxWidth
            setWidth(maxWidth);
          }
        }
      };

      document.addEventListener('pointermove', handlePointerMove, {
        signal: controller.signal,
      });
      document.addEventListener('pointerup', handlePointerUp, {
        signal: controller.signal,
      });
    },
    [width, minWidth, maxWidth, setWidth, position, isCollapsed, setCollapsed],
  );

  const handleDoubleClick = useCallback(() => {
    if (isCollapsed) {
      // If collapsed, expand to previous width
      setCollapsed(false);
      return;
    }

    if (width === maxWidth) {
      // If at max, restore to previous width or default
      setWidth(
        previousWidthRef.current !== maxWidth
          ? previousWidthRef.current
          : defaultWidth,
      );
    } else {
      // Store current width and expand to max
      previousWidthRef.current = width;
      setWidth(maxWidth);
    }
  }, [width, maxWidth, defaultWidth, setWidth, isCollapsed, setCollapsed]);

  // Actual display width: collapsed width if collapsed, otherwise normal width
  const displayWidth = isCollapsed ? COLLAPSED_WIDTH : width;

  return {
    width: displayWidth,
    isResizing,
    isCollapsed,
    handleProps: {
      onPointerDown: handlePointerDown,
      onDoubleClick: handleDoubleClick,
      style: {
        cursor: 'col-resize',
        touchAction: 'none',
      },
    },
  };
}
