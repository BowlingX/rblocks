'use client';

import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface Transform {
  x: number;
  y: number;
  scale: number;
}

interface UseCanvasGesturesOptions {
  canvasRef: React.RefObject<HTMLDivElement | null>;
  onChange: (change: Transform, isDragging: boolean) => void;
  initialX: number;
  initialY: number;
  initialScale: number;
  minZoom: number;
  maxZoom: number;
}

const getCenter = (touches: TouchList) => {
  const [t1, t2] = Array.from(touches);

  const distance = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  const centerX = (t1.clientX + t2.clientX) / 2;
  const centerY = (t1.clientY + t2.clientY) / 2;

  return { distance, centerX, centerY };
};

export function useCanvasGestures({
  canvasRef,
  initialX,
  initialY,
  initialScale,
  minZoom,
  maxZoom,
  onChange,
}: UseCanvasGesturesOptions) {
  const gestureRef = useRef<{
    startScale: number;
    startTransform: Transform;
    centerPoint: { x: number; y: number };
  } | null>(null);

  const pinchRef = useRef<{
    lastDistance: number;
    lastCenter: { x: number; y: number };
  } | null>(null);

  const touchPanRef = useRef<{
    lastX: number;
    lastY: number;
  } | null>(null);

  const transformStateRef = useRef<Transform>({
    x: initialX,
    y: initialY,
    scale: initialScale,
  });

  // Interaction state
  const [dragModeEnabled, setDragModeEnabled] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, transformX: 0, transformY: 0 });

  const setTransform = useCallback(
    (newTransform: Transform | ((prev: Transform) => Transform)) => {
      if (typeof newTransform === 'function') {
        transformStateRef.current = newTransform(transformStateRef.current);
      } else {
        transformStateRef.current = newTransform;
      }
      onChange(transformStateRef.current, isDragging);
    },
    [onChange, isDragging],
  );

  const zoomAtPoint = useCallback(
    (
      newScaleAttempt: number,
      pointX: number,
      pointY: number,
      baseTransform?: Transform,
    ) => {
      const base = baseTransform || transformStateRef.current;
      const newScale = Math.max(minZoom, Math.min(maxZoom, newScaleAttempt));

      const scaleRatio = newScale / base.scale;
      const newX = pointX - scaleRatio * (pointX - base.x);
      const newY = pointY - scaleRatio * (pointY - base.y);

      setTransform({ x: newX, y: newY, scale: newScale });
    },
    [minZoom, maxZoom, setTransform],
  );

  // Set initial transform on mount
  useEffect(() => {
    onChange(transformStateRef.current, false);
  }, [onChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const controller = new AbortController();
    const { signal } = controller;

    // ----- Prevent browser zoom at document level -----
    document.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
        }
      },
      { signal, passive: false, capture: true },
    );

    document.addEventListener('gesturestart', (e) => e.preventDefault(), {
      signal,
      capture: true,
    });
    document.addEventListener('gesturechange', (e) => e.preventDefault(), {
      signal,
      capture: true,
    });
    document.addEventListener('gestureend', (e) => e.preventDefault(), {
      signal,
      capture: true,
    });

    let isInGesture = false;

    // Track the center point of the most recent touch gesture for Safari
    let lastTouchCenter: { x: number; y: number } | null = null;

    canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          const rect = canvas.getBoundingClientRect();
          const t1 = e.touches[0];
          const t2 = e.touches[1];
          const centerX = (t1.clientX + t2.clientX) / 2;
          const centerY = (t1.clientY + t2.clientY) / 2;
          lastTouchCenter = {
            x: centerX - rect.left,
            y: centerY - rect.top,
          };
        }
      },
      { signal, capture: true },
    );

    // ----- Safari gesture events on canvas -----
    canvas.addEventListener(
      'gesturestart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        isInGesture = true;
        touchPanRef.current = null; // Cancel any touch pan

        const ge = e as unknown as {
          scale: number;
          clientX: number;
          clientY: number;
        };

        // Use the touch center if available, otherwise fall back to gesture event coords
        const rect = canvas.getBoundingClientRect();
        const centerPoint = lastTouchCenter || {
          x: ge.clientX - rect.left,
          y: ge.clientY - rect.top,
        };

        gestureRef.current = {
          startScale: ge.scale,
          startTransform: { ...transformStateRef.current },
          centerPoint,
        };
      },
      { signal },
    );

    canvas.addEventListener(
      'gesturechange',
      (e) => {
        e.preventDefault();
        e.stopPropagation();

        if (!gestureRef.current) return;

        const ge = e as unknown as {
          scale: number;
          clientX: number;
          clientY: number;
        };

        const scaleDelta = ge.scale / gestureRef.current.startScale;
        const newScale = gestureRef.current.startTransform.scale * scaleDelta;

        // Use the stored center point from gesture start
        zoomAtPoint(
          newScale,
          gestureRef.current.centerPoint.x,
          gestureRef.current.centerPoint.y,
          gestureRef.current.startTransform,
        );
      },
      { signal },
    );

    canvas.addEventListener(
      'gestureend',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        isInGesture = false;
        gestureRef.current = null;
        lastTouchCenter = null;
      },
      { signal },
    );

    // ----- Wheel: pan + zoom -----
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (isInGesture) return;

        e.preventDefault();
        e.stopPropagation();

        const rect = canvas.getBoundingClientRect();

        if (e.ctrlKey || e.metaKey) {
          const pointX = e.clientX - rect.left;
          const pointY = e.clientY - rect.top;
          const zoomIntensity = 0.01;
          const scaleDelta = 1 - e.deltaY * zoomIntensity;
          const newScale = transformStateRef.current.scale * scaleDelta;

          zoomAtPoint(newScale, pointX, pointY);
        } else {
          setTransform((prev) => ({
            ...prev,
            x: prev.x - e.deltaX,
            y: prev.y - e.deltaY,
          }));
        }
      },
      { signal, passive: false },
    );

    // ----- Touch events for pinch and pan -----
    canvas.addEventListener(
      'touchstart',
      (e) => {
        // Skip pinch setup if Safari gesture is handling it
        if (e.touches.length === 2 && !isInGesture) {
          e.preventDefault();
          touchPanRef.current = null;

          const { distance, centerX, centerY } = getCenter(e.touches);

          pinchRef.current = {
            lastDistance: distance,
            lastCenter: { x: centerX, y: centerY },
          };
        } else if (e.touches.length === 1 && !isInGesture) {
          const touch = e.touches[0];
          touchPanRef.current = {
            lastX: touch.clientX,
            lastY: touch.clientY,
          };
        }
      },
      { signal, passive: false },
    );

    canvas.addEventListener(
      'touchmove',
      (e) => {
        // Skip touch pinch if Safari gesture is handling zoom
        if (e.touches.length === 2 && pinchRef.current && !isInGesture) {
          e.preventDefault();

          const { distance, centerX, centerY } = getCenter(e.touches);

          const rect = canvas.getBoundingClientRect();
          const current = transformStateRef.current;

          const centerInCanvas = {
            x: centerX - rect.left,
            y: centerY - rect.top,
          };

          const panX = centerX - pinchRef.current.lastCenter.x;
          const panY = centerY - pinchRef.current.lastCenter.y;

          const scaleRatio = distance / pinchRef.current.lastDistance;
          const newScale = Math.max(
            minZoom,
            Math.min(maxZoom, current.scale * scaleRatio),
          );
          const actualScaleRatio = newScale / current.scale;

          const newX =
            centerInCanvas.x -
            actualScaleRatio * (centerInCanvas.x - current.x) +
            panX;
          const newY =
            centerInCanvas.y -
            actualScaleRatio * (centerInCanvas.y - current.y) +
            panY;

          setTransform({ x: newX, y: newY, scale: newScale });

          pinchRef.current.lastDistance = distance;
          pinchRef.current.lastCenter = {
            x: centerX,
            y: centerY,
          };
        } else if (
          e.touches.length === 1 &&
          touchPanRef.current &&
          !pinchRef.current &&
          !isInGesture
        ) {
          e.preventDefault();

          const touch = e.touches[0];
          const dx = touch.clientX - touchPanRef.current.lastX;
          const dy = touch.clientY - touchPanRef.current.lastY;

          setTransform((prev) => ({
            ...prev,
            x: prev.x + dx,
            y: prev.y + dy,
          }));

          touchPanRef.current.lastX = touch.clientX;
          touchPanRef.current.lastY = touch.clientY;
        }
      },
      { signal, passive: false },
    );

    canvas.addEventListener(
      'touchend',
      (e) => {
        if (e.touches.length === 0) {
          pinchRef.current = null;
          touchPanRef.current = null;
        } else if (e.touches.length === 1 && !isInGesture) {
          pinchRef.current = null;
          const touch = e.touches[0];
          touchPanRef.current = {
            lastX: touch.clientX,
            lastY: touch.clientY,
          };
        }
      },
      { signal },
    );

    canvas.addEventListener(
      'touchcancel',
      () => {
        pinchRef.current = null;
        touchPanRef.current = null;
      },
      { signal },
    );

    return () => controller.abort();
  }, [canvasRef, setTransform, zoomAtPoint, minZoom, maxZoom]);

  // ========================================================================
  // Keyboard for drag mode (Space key)
  // ========================================================================

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'Space' && !e.repeat) {
          const activeElement = document.activeElement;
          if (activeElement && activeElement !== document.body) {
            // Skip if focused on an element outside the canvas
            if (!canvasRef.current?.contains(activeElement)) {
              return;
            }
            // Skip if focused inside a contenteditable element (e.g., TipTap editor)
            if (
              activeElement instanceof HTMLElement &&
              activeElement.closest('[contenteditable="true"]')
            ) {
              return;
            }
          }
          e.preventDefault();
          if (activeElement instanceof HTMLElement) {
            activeElement.blur();
          }
          setDragModeEnabled(true);
        }
      },
      { signal },
    );

    window.addEventListener(
      'keyup',
      (e) => {
        if (e.code === 'Space') {
          setDragModeEnabled(false);
          setIsDragging(false);
        }
      },
      { signal },
    );

    return () => controller.abort();
  }, [canvasRef]);

  // ========================================================================
  // Pointer events for drag (Space + mouse)
  // ========================================================================

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!dragModeEnabled || e.button !== 0) return;

      e.preventDefault();
      setIsDragging(true);
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        transformX: transformStateRef.current.x,
        transformY: transformStateRef.current.y,
      };
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [dragModeEnabled],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging) return;

      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;

      setTransform((prev) => ({
        ...prev,
        x: dragStartRef.current.transformX + dx,
        y: dragStartRef.current.transformY + dy,
      }));
    },
    [isDragging, setTransform],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (isDragging) {
        setIsDragging(false);
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      }
    },
    [isDragging],
  );

  return useMemo(
    () => ({
      transformStateRef,
      isDragging,
      setTransform,
      dragModeEnabled,
      handlePointerDown,
      handlePointerMove,
      handlePointerUp,
    }),
    [
      dragModeEnabled,
      handlePointerDown,
      handlePointerMove,
      handlePointerUp,
      setTransform,
      isDragging,
    ],
  );
}
