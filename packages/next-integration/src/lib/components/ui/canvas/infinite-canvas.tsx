'use client';

import clsx from 'clsx';
import React, {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import { useCanvasAnimation } from './hooks/useCanvasAnimation';
import { type Transform, useCanvasGestures } from './hooks/useCanvasGestures';

export interface CanvasControls {
  dragModeEnabled: boolean;
  isDragging: boolean;
  animateTo: (
    x: number,
    y: number,
    scale?: number,
    immediate?: boolean,
  ) => void;
  animateToElement: (
    element: HTMLElement,
    options?: { scale?: number; padding?: number; immediate?: boolean },
  ) => void;
  fitToElement: (
    element: HTMLElement,
    options?: { padding?: number; immediate?: boolean },
  ) => void;
  resetView: (immediate?: boolean) => void;
  zoomTo: (scale: number, immediate?: boolean) => void;
}

export interface InfiniteCanvasRef extends CanvasControls {
  canvasElement: HTMLDivElement | null;
  contentElement: HTMLDivElement | null;
}

interface InfiniteCanvasProps {
  children: React.ReactNode;
  minZoom?: number;
  maxZoom?: number;
  className?: string;
  style?: React.CSSProperties;
  contentClassName?: string;
  initialScale?: number;
  initialTranslateX?: number;
  initialTranslateY?: number;
  showGrid?: boolean;
  gridSize?: number;
  gridColor?: string;
  onTransformStart?: () => void;
  onTransformEnd?: () => void;
}

// ============================================================================
// Context
// ============================================================================

const CanvasContext = createContext<CanvasControls | null>(null);

export const useCanvasControls = (): CanvasControls => {
  const context = useContext(CanvasContext);
  if (!context) {
    throw new Error('useCanvasControls must be used within an InfiniteCanvas');
  }
  return context;
};

// ============================================================================
// Main Component
// ============================================================================

const InfiniteCanvas = forwardRef<InfiniteCanvasRef, InfiniteCanvasProps>(
  (
    {
      children,
      minZoom = 0.1,
      maxZoom = 10,
      className,
      style,
      contentClassName,
      initialScale = 1,
      initialTranslateX = 0,
      initialTranslateY = 0,
      showGrid = false,
      gridSize = 20,
      gridColor = 'rgba(200, 200, 200, 0.3)',
      onTransformEnd,
      onTransformStart,
    },
    ref,
  ) => {
    const canvasRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);

    // Track if we're currently transforming
    const isTransformingRef = useRef(false);
    const transformEndTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const handleTransformStart = useCallback(() => {
      if (!isTransformingRef.current) {
        isTransformingRef.current = true;
        onTransformStart?.();
      }
      // Clear any pending end timeout
      if (transformEndTimeoutRef.current) {
        clearTimeout(transformEndTimeoutRef.current);
        transformEndTimeoutRef.current = null;
      }
    }, [onTransformStart]);

    const handleTransformEnd = useCallback(() => {
      // Debounce the end event to avoid flickering during rapid transforms
      if (transformEndTimeoutRef.current) {
        clearTimeout(transformEndTimeoutRef.current);
      }
      transformEndTimeoutRef.current = setTimeout(() => {
        isTransformingRef.current = false;
        onTransformEnd?.();
        transformEndTimeoutRef.current = null;
      }, 150);
    }, [onTransformEnd]);

    const onGestureChange = useCallback(
      (transform: Transform, isDragging: boolean) => {
        if (contentRef.current) {
          const { x, y, scale } = transform;
          contentRef.current.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
          if (!isDragging) {
            handleTransformStart();
            handleTransformEnd();
          }
        }
      },
      [handleTransformEnd, handleTransformStart],
    );

    useEffect(() => {
      return () => {
        if (transformEndTimeoutRef.current) {
          clearTimeout(transformEndTimeoutRef.current);
        }
      };
    }, []);

    // Gesture handling
    const {
      transformStateRef,
      setTransform,
      isDragging,
      dragModeEnabled,
      handlePointerDown,
      handlePointerUp,
      handlePointerMove,
    } = useCanvasGestures({
      canvasRef,
      initialScale,
      onChange: onGestureChange,
      initialX: initialTranslateX,
      initialY: initialTranslateY,
      minZoom,
      maxZoom,
    });

    useEffect(() => {
      if (dragModeEnabled) {
        return onTransformStart?.();
      }
      onTransformEnd?.();
    }, [dragModeEnabled, onTransformEnd, onTransformStart]);

    // Animation
    const { animateTransform } = useCanvasAnimation({
      transformRef: transformStateRef,
      setTransform,
    });

    // ========================================================================
    // Control methods
    // ========================================================================

    const animateTo = useCallback(
      (x: number, y: number, scale?: number, immediate = false) => {
        animateTransform(
          { x, y, scale: scale ?? transformStateRef.current.scale },
          immediate,
        );
      },
      [animateTransform, transformStateRef],
    );

    const animateToElement = useCallback(
      (
        element: HTMLElement,
        options: { scale?: number; padding?: number; immediate?: boolean } = {},
      ) => {
        if (!canvasRef.current) return;

        const { scale: targetScale, padding = 0, immediate = false } = options;
        const canvasRect = canvasRef.current.getBoundingClientRect();
        const elementRect = element.getBoundingClientRect();
        const current = transformStateRef.current;

        const elementX =
          (elementRect.left - canvasRect.left - current.x) / current.scale;
        const elementY =
          (elementRect.top - canvasRect.top - current.y) / current.scale;
        const elementWidth = elementRect.width / current.scale;
        const elementHeight = elementRect.height / current.scale;

        const elementCenterX = elementX + elementWidth / 2;
        const elementCenterY = elementY + elementHeight / 2;

        const newScale = targetScale
          ? Math.max(minZoom, Math.min(maxZoom, targetScale))
          : current.scale;

        const viewportCenterX = (canvasRect.width - padding * 2) / 2 + padding;
        const viewportCenterY = (canvasRect.height - padding * 2) / 2 + padding;

        const newX = viewportCenterX - elementCenterX * newScale;
        const newY = viewportCenterY - elementCenterY * newScale;

        animateTransform({ x: newX, y: newY, scale: newScale }, immediate);
      },
      [transformStateRef, minZoom, maxZoom, animateTransform],
    );

    const fitToElement = useCallback(
      (
        element: HTMLElement,
        options: { padding?: number; immediate?: boolean } = {},
      ) => {
        if (!canvasRef.current) return;

        const { padding = 50, immediate = false } = options;
        const canvasRect = canvasRef.current.getBoundingClientRect();
        const elementRect = element.getBoundingClientRect();
        const current = transformStateRef.current;

        const elementWidth = elementRect.width / current.scale;
        const elementHeight = elementRect.height / current.scale;

        const availableWidth = canvasRect.width - padding * 2;
        const availableHeight = canvasRect.height - padding * 2;

        const scaleX = availableWidth / elementWidth;
        const scaleY = availableHeight / elementHeight;
        const newScale = Math.max(
          minZoom,
          Math.min(maxZoom, Math.min(scaleX, scaleY)),
        );

        animateToElement(element, { scale: newScale, padding, immediate });
      },
      [transformStateRef, minZoom, maxZoom, animateToElement],
    );

    const resetView = useCallback(
      (immediate = false) => {
        animateTransform(
          { x: initialTranslateX, y: initialTranslateY, scale: initialScale },
          immediate,
        );
      },
      [animateTransform, initialTranslateX, initialTranslateY, initialScale],
    );

    const zoomTo = useCallback(
      (scale: number, immediate = false) => {
        if (!canvasRef.current) return;

        const canvasRect = canvasRef.current.getBoundingClientRect();
        const centerX = canvasRect.width / 2;
        const centerY = canvasRect.height / 2;
        const current = transformStateRef.current;

        const newScale = Math.max(minZoom, Math.min(maxZoom, scale));
        const scaleRatio = newScale / current.scale;

        const newX = centerX - scaleRatio * (centerX - current.x);
        const newY = centerY - scaleRatio * (centerY - current.y);

        animateTransform({ x: newX, y: newY, scale: newScale }, immediate);
      },
      [transformStateRef, minZoom, maxZoom, animateTransform],
    );

    // ========================================================================
    // Controls object & ref
    // ========================================================================

    const controls: CanvasControls = useMemo(
      () => ({
        animateTo,
        isDragging,
        dragModeEnabled,
        animateToElement,
        fitToElement,
        resetView,
        zoomTo,
      }),
      [
        animateTo,
        isDragging,
        dragModeEnabled,
        animateToElement,
        fitToElement,
        resetView,
        zoomTo,
      ],
    );

    useImperativeHandle(
      ref,
      () => ({
        ...controls,
        canvasElement: canvasRef.current,
        contentElement: contentRef.current,
      }),
      [controls],
    );

    // ========================================================================
    // Render
    // ========================================================================

    const gridBackground = showGrid
      ? {
          backgroundImage: `
            linear-gradient(${gridColor} 1px, transparent 1px),
            linear-gradient(90deg, ${gridColor} 1px, transparent 1px)
          `,
          backgroundSize: `${gridSize}px ${gridSize}px`,
        }
      : {};

    return (
      <CanvasContext.Provider value={controls}>
        <div
          ref={canvasRef}
          className={clsx(
            className,
            'fixed overflow-hidden focus-visible:outline-none',
          )}
          style={{
            cursor: dragModeEnabled
              ? isDragging
                ? 'grabbing'
                : 'grab'
              : 'default',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            WebkitUserSelect: dragModeEnabled ? 'none' : 'auto',
            userSelect: dragModeEnabled ? 'none' : 'auto',
            touchAction: 'none',
            ...gridBackground,
            ...style,
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <div
            ref={contentRef}
            className={contentClassName}
            style={{
              transformOrigin: '0 0',
              pointerEvents: dragModeEnabled ? 'none' : 'auto',
            }}
          >
            {children}
          </div>
        </div>
      </CanvasContext.Provider>
    );
  },
);

InfiniteCanvas.displayName = 'InfiniteCanvas';

// ============================================================================
// Layout Components
// ============================================================================

interface CanvasItemProps {
  children: React.ReactNode;
  x?: number;
  y?: number;
  width?: number | string;
  height?: number | string;
  className?: string;
  style?: React.CSSProperties;
  id?: string;
}

export const CanvasItem = ({
  children,
  x = 0,
  y = 0,
  width,
  height,
  className,
  style,
  id,
}: CanvasItemProps) => (
  <div
    id={id}
    className={clsx('absolute', className)}
    style={{ left: x, top: y, width, height, ...style }}
  >
    {children}
  </div>
);

export type CanvasLayoutType = 'free' | 'grid' | 'horizontal' | 'vertical';

interface CanvasLayoutProps {
  children: React.ReactNode;
  layout: CanvasLayoutType;
  x?: number;
  y?: number;
  gap?: number;
  columns?: number;
  itemWidth?: number;
  itemHeight?: number;
  className?: string;
}

export const CanvasLayout = ({
  children,
  layout,
  x = 0,
  y = 0,
  gap = 20,
  columns = 3,
  itemWidth = 200,
  itemHeight = 200,
  className,
}: CanvasLayoutProps) => {
  const calculatePosition = (index: number) => {
    switch (layout) {
      case 'horizontal':
        return { x: index * (itemWidth + gap), y: 0 };
      case 'vertical':
        return { x: 0, y: index * (itemHeight + gap) };
      case 'grid':
        return {
          x: (index % columns) * (itemWidth + gap),
          y: Math.floor(index / columns) * (itemHeight + gap),
        };
      default:
        return { x: 0, y: 0 };
    }
  };

  return (
    <div className={clsx('absolute', className)} style={{ left: x, top: y }}>
      {React.Children.map(children, (child, index) => {
        if (!React.isValidElement(child)) return child;
        if (layout === 'free') return child;

        const pos = calculatePosition(index);
        return (
          <div
            className="absolute"
            style={{
              left: pos.x,
              top: pos.y,
              width: itemWidth,
              height: itemHeight,
            }}
          >
            {child}
          </div>
        );
      })}
    </div>
  );
};

export default InfiniteCanvas;
