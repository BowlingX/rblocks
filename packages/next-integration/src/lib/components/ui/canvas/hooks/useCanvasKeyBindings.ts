'use client';

import { useEffect, useRef } from 'react';
import type { CanvasControls } from '../infinite-canvas';

type Tool = 'select' | 'hand';

interface UseCanvasKeyBindingsOptions {
  controlsRef: React.RefObject<CanvasControls | null>;
  tool: Tool;
  canvasRef: React.RefObject<HTMLElement | null>;
}

export function useCanvasKeyBindings({
  controlsRef,
  tool,
  canvasRef,
}: UseCanvasKeyBindingsOptions) {
  const toolRef = useRef(tool);
  toolRef.current = tool;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const getControls = () => controlsRef.current;

    // Space hold: enable drag mode temporarily (only when tool is 'select')
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'Space' && !e.repeat) {
          // Only activate drag mode when using the select tool
          if (toolRef.current !== 'select') return;

          const activeElement = document.activeElement;
          if (activeElement && activeElement !== document.body) {
            // Skip if focused on an element outside the canvas
            if (!canvasRef.current?.contains(activeElement)) {
              return;
            }
            // Skip if focused inside a contenteditable element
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
          getControls()?.setDragModeEnabled(true);
        }

        // Zoom shortcuts (Cmd/Ctrl + key)
        if (e.metaKey || e.ctrlKey) {
          const controls = getControls();
          switch (e.key) {
            case '=':
            case '+':
              e.preventDefault();
              controls?.zoomIn();
              break;
            case '-':
              e.preventDefault();
              controls?.zoomOut();
              break;
            case '0':
              e.preventDefault();
              controls?.resetView();
              break;
            case '1':
              e.preventDefault();
              controls?.fitToContent();
              break;
          }
        }
      },
      { signal },
    );

    window.addEventListener(
      'keyup',
      (e) => {
        if (e.code === 'Space') {
          // Only release if we're in select mode (space-hold drag)
          if (toolRef.current === 'select') {
            getControls()?.setDragModeEnabled(false);
          }
        }
      },
      { signal },
    );

    return () => controller.abort();
  }, [canvasRef, controlsRef]);
}
