import type { RefObject } from 'react';
import type { StoreApi } from 'zustand';
import { createStore } from 'zustand';
import type { InfiniteCanvasRef } from '@/lib/components/ui/canvas/infinite-canvas';
import type { OverlayRect } from '../store';

// =============================================================================
// TYPES
// =============================================================================

type Tool = 'select' | 'hand';

interface EditorCanvasState {
  tool: Tool;
  /** Whether space-hold drag is temporarily active (visual-only). */
  spaceDragActive: boolean;
  zoom: number;
}

interface EditorCanvasActions {
  setTool: (tool: Tool) => void;
  setSpaceDragActive: (active: boolean) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  zoomTo100: () => void;
  resetView: () => void;
  fitToContent: () => void;
  /** Scroll (and zoom if needed) to bring a screen-space rect into view. */
  scrollToRect: (rect: OverlayRect) => void;
}

export type EditorCanvasStore = EditorCanvasState & EditorCanvasActions;

// =============================================================================
// STORE FACTORY
// =============================================================================

export interface EditorCanvasStoreBundle {
  store: EditorCanvasStoreApi;
  /** Mutable ref — EditorCanvas binds this to the InfiniteCanvas instance. */
  canvasRef: RefObject<InfiniteCanvasRef | null>;
}

export function createEditorCanvasStore(): EditorCanvasStoreBundle {
  const canvasRef: RefObject<InfiniteCanvasRef | null> = { current: null };

  const store = createStore<EditorCanvasStore>((set) => ({
    tool: 'select',
    spaceDragActive: false,
    zoom: 100,

    setTool: (tool) => {
      set({ tool, spaceDragActive: false });
      canvasRef.current?.setDragModeEnabled(tool === 'hand');
    },

    setSpaceDragActive: (active) => {
      set({ spaceDragActive: active });
    },

    zoomIn: () => {
      canvasRef.current?.zoomIn();
    },

    zoomOut: () => {
      canvasRef.current?.zoomOut();
    },

    zoomTo100: () => {
      canvasRef.current?.zoomTo(1);
    },

    resetView: () => {
      canvasRef.current?.resetView();
    },

    fitToContent: () => {
      canvasRef.current?.fitToContent();
    },

    scrollToRect: (rect) => {
      const canvas = canvasRef.current;
      if (!canvas?.canvasElement || !canvas.contentElement) return;

      // rect is in screen coordinates (accounts for iframe offset + canvas scale).
      // Derive current transform from DOM rects (transform-origin is 0 0).
      const canvasRect = canvas.canvasElement.getBoundingClientRect();
      const contentRect = canvas.contentElement.getBoundingClientRect();
      const currentX = contentRect.left - canvasRect.left;
      const currentY = contentRect.top - canvasRect.top;
      const currentScale =
        contentRect.width / canvas.contentElement.offsetWidth;

      // FIXME: Review padding when we have done the node controls, they should always fit within
      const padding = 40;
      const viewportW = canvasRect.width - padding * 2;
      const viewportH = canvasRect.height - padding * 2;

      // Element dimensions in content-space (un-scaled)
      const elW = rect.width / currentScale;
      const elH = rect.height / currentScale;

      // Target 100% scale, but shrink if the element doesn't fit
      const newScale = Math.min(1, viewportW / elW, viewportH / elH);

      // Element center in screen space
      const elCenterX = rect.left + rect.width / 2;
      const elCenterY = rect.top + rect.height / 2;

      // Element center in content-space
      const contentElCenterX =
        (elCenterX - canvasRect.left - currentX) / currentScale;
      const contentElCenterY =
        (elCenterY - canvasRect.top - currentY) / currentScale;

      // Target transform to center the element at the new scale
      const viewportCenterX = canvasRect.width / 2;
      const viewportCenterY = canvasRect.height / 2;

      canvas.animateTo(
        viewportCenterX - contentElCenterX * newScale,
        viewportCenterY - contentElCenterY * newScale,
        newScale,
      );
    },
  }));

  return { store, canvasRef };
}

export type EditorCanvasStoreApi = StoreApi<EditorCanvasStore>;
