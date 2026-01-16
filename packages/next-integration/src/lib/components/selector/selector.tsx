import clsx from 'clsx';
import { type CSSProperties, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  type ElementPosition,
  findIntersectingElements,
  normalizeRect,
} from './selector-utils';

interface SelectorProps {
  /**
   * Map of element IDs to their DOMRect for collision detection
   */
  elementsMap: Map<string, HTMLElement>;
  /**
   * Callback function that will be called with the IDs of elements
   * that intersect with the selection rectangle when the user stops dragging
   */
  onSelection: (selectedElements: Promise<HTMLElement[]>) => void;
  /**
   * Optional CSS class name for the selection rectangle
   */
  className?: string;

  /**
   * if passed, will only act within a specific container
   */
  container?: HTMLElement | null;
}

/**
 * A component that allows users to select elements by drawing a rectangle.
 */
export const Selector = ({
  elementsMap,
  onSelection,
  className,
  container,
}: SelectorProps) => {
  const [isSelecting, setIsSelecting] = useState(false);

  const [selectionRect, setSelectionRect] = useState<ElementPosition | null>(
    null,
  );

  const handleMouseDown = useCallback(
    (e: MouseEvent) => {
      if (e.button !== 0) {
        // 0 == left click
        return;
      }

      if (container && !container.contains(e.target as Node)) {
        return;
      }

      const startX = e.clientX;
      const startY = e.clientY;

      setIsSelecting(true);
      setSelectionRect({
        startX,
        startY,
        width: 0,
        height: 0,
      });
    },
    [container],
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isSelecting || !selectionRect) return;

      const currentX = e.clientX;
      const currentY = e.clientY;

      const width = currentX - selectionRect.startX;
      const height = currentY - selectionRect.startY;

      setSelectionRect({
        ...selectionRect,
        width,
        height,
      });

      onSelection(findIntersectingElements(selectionRect, elementsMap));
    },
    [elementsMap, isSelecting, onSelection, selectionRect],
  );

  const handleMouseUp = useCallback(() => {
    if (!isSelecting || !selectionRect) return;
    onSelection(findIntersectingElements(selectionRect, elementsMap));

    setIsSelecting(false);
    setSelectionRect(null);
  }, [elementsMap, isSelecting, onSelection, selectionRect]);

  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => handleMouseMove(e);
    const handleGlobalMouseUp = () => handleMouseUp();
    const handleGlobalMouseDown = (e: MouseEvent) => handleMouseDown(e);
    const controller = new AbortController();
    window.addEventListener('mousedown', handleGlobalMouseDown, {
      signal: controller.signal,
    });
    window.addEventListener('mousemove', handleGlobalMouseMove, {
      signal: controller.signal,
    });
    window.addEventListener('mouseup', handleGlobalMouseUp, {
      signal: controller.signal,
    });

    return () => {
      controller.abort();
    };
  }, [handleMouseMove, handleMouseUp, handleMouseDown]);

  // Calculate the style for the selection rectangle
  const getSelectionStyle = () => {
    if (!selectionRect) {
      return;
    }
    const { startX, startY, width, height } = selectionRect;
    const normalizedRect = normalizeRect({ startX, startY, width, height });

    return {
      left: `${normalizedRect.startX}px`,
      top: `${normalizedRect.startY}px`,
      width: `${normalizedRect.width}px`,
      height: `${normalizedRect.height}px`,
      position: 'fixed',
      zIndex: 9999,
    } as CSSProperties;
  };

  return (
    <>
      {isSelecting &&
        selectionRect &&
        createPortal(
          <div
            className={clsx(
              'pointer-events-none border-1 border-blue-500 bg-blue-200/70',
              className,
            )}
            style={getSelectionStyle()}
          />,
          document.body,
        )}
    </>
  );
};
