'use client';

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect';
import clsx from 'clsx';
import type React from 'react';
import {
  createContext,
  type Ref,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import { useCanvasAnimation } from './hooks/useCanvasAnimation';
import { type Transform, useCanvasGestures } from './hooks/useCanvasGestures';
import styles from './styles.module.css';

export interface CanvasControls {
  dragModeEnabled: boolean;
  isDragging: boolean;
  setDragModeEnabled: (enabled: boolean) => void;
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
  fitToContent: (options?: { padding?: number; immediate?: boolean }) => void;
  resetView: (immediate?: boolean) => void;
  zoomTo: (scale: number, immediate?: boolean) => void;
  zoomIn: () => void;
  zoomOut: () => void;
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
  center?: boolean | 'horizontal' | 'vertical' | 'both';
  onTransformStart?: () => void;
  onTransformEnd?: () => void;
  onScaleChange?: (scale: number) => void;
  ref?: Ref<InfiniteCanvasRef>;
}

const CanvasContext = createContext<CanvasControls | null>(null);

export const useCanvasControls = (): CanvasControls => {
  const context = useContext(CanvasContext);
  if (!context) {
    throw new Error('useCanvasControls must be used within an InfiniteCanvas');
  }
  return context;
};

/**
 * An **Infinite Canvas** component that supports zooming, panning, and dragging.
 */
function InfiniteCanvas({
  children,
  minZoom = 0.1,
  maxZoom = 10,
  className,
  style,
  contentClassName,
  initialScale = 1,
  initialTranslateX = 0,
  initialTranslateY = 0,
  center,
  onTransformEnd,
  onTransformStart,
  onScaleChange,
  ref,
}: InfiniteCanvasProps) {
  const centerAxis = center === true ? 'both' : center;
  const centerX = centerAxis === 'both' || centerAxis === 'horizontal';
  const centerY = centerAxis === 'both' || centerAxis === 'vertical';

  const canvasRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // Track if we're currently transforming
  const isTransformingRef = useRef(false);
  const transformEndTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const dragModeEnabledRef = useRef(false);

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

  const onScaleChangeRef = useRef(onScaleChange);
  onScaleChangeRef.current = onScaleChange;

  const onGestureChange = useCallback(
    (transform: Transform, isDragging: boolean) => {
      if (contentRef.current) {
        const { x, y, scale } = transform;
        contentRef.current.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
        onScaleChangeRef.current?.(scale);
        // Skip debounced transform start/end during drag mode — the
        // useEffect on dragModeEnabled already manages isCanvasTransforming.
        if (!isDragging && !dragModeEnabledRef.current) {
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
    setIsDragging,
    dragModeEnabled,
    setDragModeEnabled,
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

  dragModeEnabledRef.current = dragModeEnabled;

  // Center content in viewport on mount
  const hasCenteredRef = useRef(false);
  useIsoLayoutEffect(() => {
    if (
      (!centerX && !centerY) ||
      hasCenteredRef.current ||
      !canvasRef.current ||
      !contentRef.current
    )
      return;
    hasCenteredRef.current = true;
    const canvasRect = canvasRef.current.getBoundingClientRect();
    const contentRect = contentRef.current.getBoundingClientRect();
    const x = centerX
      ? (canvasRect.width - contentRect.width * initialScale) / 2
      : initialTranslateX;
    const y = centerY
      ? (canvasRect.height - contentRect.height * initialScale) / 2
      : initialTranslateY;
    setTransform({ x, y, scale: initialScale });
  }, [
    centerX,
    centerY,
    initialScale,
    initialTranslateX,
    initialTranslateY,
    setTransform,
  ]);

  // Animation
  const { animateTransform, cancelAnimation } = useCanvasAnimation({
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
      if ((centerX || centerY) && contentRef.current && canvasRef.current) {
        const canvasRect = canvasRef.current.getBoundingClientRect();
        const contentRect = contentRef.current.getBoundingClientRect();
        const current = transformStateRef.current;

        const contentW = contentRect.width / current.scale;
        const contentH = contentRect.height / current.scale;
        const originX =
          (contentRect.left - canvasRect.left - current.x) / current.scale;
        const originY =
          (contentRect.top - canvasRect.top - current.y) / current.scale;

        const centeredX =
          canvasRect.width / 2 - (originX + contentW / 2) * initialScale;
        const centeredY =
          canvasRect.height / 2 - (originY + contentH / 2) * initialScale;

        animateTransform(
          {
            x: centerX ? centeredX : initialTranslateX,
            y: centerY ? centeredY : initialTranslateY,
            scale: initialScale,
          },
          immediate,
        );
      } else {
        animateTransform(
          {
            x: initialTranslateX,
            y: initialTranslateY,
            scale: initialScale,
          },
          immediate,
        );
      }
    },
    [
      centerX,
      centerY,
      animateTransform,
      transformStateRef,
      initialTranslateX,
      initialTranslateY,
      initialScale,
    ],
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

  const fitToContent = useCallback(
    (options: { padding?: number; immediate?: boolean } = {}) => {
      if (contentRef.current) {
        fitToElement(contentRef.current, options);
      }
    },
    [fitToElement],
  );

  const zoomIn = useCallback(() => {
    const newScale = transformStateRef.current.scale + 0.1;
    zoomTo(newScale);
  }, [zoomTo, transformStateRef]);

  const zoomOut = useCallback(() => {
    const newScale = transformStateRef.current.scale - 0.1;
    zoomTo(newScale);
  }, [zoomTo, transformStateRef]);

  const setDragMode = useCallback(
    (enabled: boolean) => {
      if (enabled) {
        // Cancel any running animation (e.g. scrollToRect) so it doesn't
        // interfere with drag mode or fire stale transformEnd callbacks.
        cancelAnimation();
        if (transformEndTimeoutRef.current) {
          clearTimeout(transformEndTimeoutRef.current);
          transformEndTimeoutRef.current = null;
        }
        // Reset the internal guard so subsequent gesture changes (panning)
        // correctly fire onTransformStart after drag mode ends.
        isTransformingRef.current = false;
      }
      setDragModeEnabled(enabled);
      if (enabled) {
        onTransformStart?.();
      } else {
        setIsDragging(false);
        isTransformingRef.current = false;
        onTransformEnd?.();
      }
    },
    [
      setDragModeEnabled,
      setIsDragging,
      onTransformStart,
      onTransformEnd,
      cancelAnimation,
    ],
  );

  // ========================================================================
  // Controls object & ref
  // ========================================================================

  const controls: CanvasControls = useMemo(
    () => ({
      animateTo,
      isDragging,
      dragModeEnabled,
      setDragModeEnabled: setDragMode,
      animateToElement,
      fitToElement,
      fitToContent,
      resetView,
      zoomTo,
      zoomIn,
      zoomOut,
    }),
    [
      animateTo,
      isDragging,
      dragModeEnabled,
      setDragMode,
      animateToElement,
      fitToElement,
      fitToContent,
      resetView,
      zoomTo,
      zoomIn,
      zoomOut,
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

  return (
    <CanvasContext.Provider value={controls}>
      <div
        ref={canvasRef}
        className={clsx(className, styles.root)}
        style={{
          cursor: dragModeEnabled
            ? isDragging
              ? 'grabbing'
              : 'grab'
            : 'default',
          WebkitUserSelect: dragModeEnabled ? 'none' : 'auto',
          userSelect: dragModeEnabled ? 'none' : 'auto',
          ...style,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div
          ref={contentRef}
          className={clsx(styles.content, contentClassName)}
          style={{
            pointerEvents: dragModeEnabled ? 'none' : 'auto',
          }}
        >
          {children}
        </div>
      </div>
    </CanvasContext.Provider>
  );
}

export { InfiniteCanvas };
