'use client';

import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clamp,
  computePinchTransform,
  computeWheelScale,
  getTouchCenter,
  type Transform,
  zoomAtPoint,
} from '../geometry';

export type { Transform };

interface UseCanvasGesturesOptions {
  canvasRef: React.RefObject<HTMLDivElement | null>;
  onChange: (change: Transform, isDragging: boolean) => void;
  initialX: number;
  initialY: number;
  initialScale: number;
  minZoom: number;
  maxZoom: number;
}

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

  const wheelRef = useRef({
    lastTime: 0,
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

  const zoomToPoint = useCallback(
    (
      newScaleAttempt: number,
      pointX: number,
      pointY: number,
      baseTransform?: Transform,
    ) => {
      const base = baseTransform || transformStateRef.current;
      const clamped = clamp(newScaleAttempt, minZoom, maxZoom);
      setTransform(zoomAtPoint(base, clamped, pointX, pointY));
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
      { signal, capture: true, passive: true },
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
        zoomToPoint(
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

          const now = e.timeStamp;
          const dt = now - wheelRef.current.lastTime;
          wheelRef.current.lastTime = now;

          const newScale = computeWheelScale(
            e.deltaY,
            dt,
            transformStateRef.current.scale,
          );

          zoomToPoint(newScale, pointX, pointY);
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

          const { distance, centerX, centerY } = getTouchCenter(e.touches);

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

          const { distance, centerX, centerY } = getTouchCenter(e.touches);

          const rect = canvas.getBoundingClientRect();
          const focalPoint = {
            x: centerX - rect.left,
            y: centerY - rect.top,
          };
          const pan = {
            x: centerX - pinchRef.current.lastCenter.x,
            y: centerY - pinchRef.current.lastCenter.y,
          };

          setTransform(
            computePinchTransform(
              transformStateRef.current,
              distance,
              pinchRef.current.lastDistance,
              focalPoint,
              pan,
              minZoom,
              maxZoom,
            ),
          );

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
  }, [canvasRef, setTransform, zoomToPoint, minZoom, maxZoom]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!dragModeEnabled || e.button !== 0) return;

      // Blur any focused element before preventing default,
      // since preventDefault() suppresses the native blur-on-click.
      if (
        document.activeElement instanceof HTMLElement &&
        document.activeElement !== document.body
      ) {
        document.activeElement.blur();
      }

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
      setIsDragging,
      setTransform,
      dragModeEnabled,
      setDragModeEnabled,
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
