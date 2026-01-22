'use client';

import { useCallback, useRef, useState } from 'react';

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
}

interface UseResizeReturn {
  /** Current width */
  width: number;
  /** Whether currently resizing */
  isResizing: boolean;
  /** Props to spread on the resize handle */
  handleProps: {
    onPointerDown: (e: React.PointerEvent) => void;
    onDoubleClick: () => void;
    style: React.CSSProperties;
  };
}

export function useResize({
  defaultWidth = 280,
  minWidth = 200,
  maxWidth = 400,
  width: controlledWidth,
  onWidthChange,
  position = 'left',
}: UseResizeOptions = {}): UseResizeReturn {
  const [internalWidth, setInternalWidth] = useState(defaultWidth);
  const [isResizing, setIsResizing] = useState(false);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);
  const previousWidthRef = useRef(defaultWidth);

  const width = controlledWidth ?? internalWidth;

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

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      setIsResizing(true);
      startXRef.current = e.clientX;
      startWidthRef.current = width;

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const delta = moveEvent.clientX - startXRef.current;
        // For left sidebar, moving handle right increases width
        // For right sidebar, moving handle left increases width
        const newWidth =
          position === 'left'
            ? startWidthRef.current + delta
            : startWidthRef.current - delta;

        const clampedWidth = Math.min(maxWidth, Math.max(minWidth, newWidth));
        setWidth(clampedWidth);
      };

      const handlePointerUp = () => {
        setIsResizing(false);
        document.removeEventListener('pointermove', handlePointerMove);
        document.removeEventListener('pointerup', handlePointerUp);
      };

      document.addEventListener('pointermove', handlePointerMove);
      document.addEventListener('pointerup', handlePointerUp);
    },
    [width, minWidth, maxWidth, setWidth, position],
  );

  const handleDoubleClick = useCallback(() => {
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
  }, [width, maxWidth, defaultWidth, setWidth]);

  return {
    width,
    isResizing,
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
