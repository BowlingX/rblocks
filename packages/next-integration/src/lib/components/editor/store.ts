import type { RefObject } from 'react';
import { create } from 'zustand';
import { getSelectionInfo } from './selection';

// =============================================================================
// TYPES
// =============================================================================

export interface OverlayRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export type DropPosition = 'before' | 'after' | 'inside';
export type LayoutDirection = 'horizontal' | 'vertical';

export interface DropTarget {
  iframeId: string;
  nodeId: string;
  position: DropPosition;
  direction: LayoutDirection;
  rect: OverlayRect; // Screen coordinates
  slotName?: string | null; // Only present when position is 'inside' and element has data-slot
}

export interface HoveredElement {
  iframeId: string;
  nodeId: string;
  rect: OverlayRect; // Screen coordinates
  element: Element;
}

export interface RegisteredIframe {
  id: string;
  iframeRef: RefObject<HTMLIFrameElement | null>;
}

export interface ElementAtPointResult {
  iframeId: string;
  element: Element;
  slotElement: Element | null;
  /** The node that owns the slot (if slotElement is present) */
  slotOwnerNodeId: string | null;
  nodeId: string;
  rect: OverlayRect; // Screen coordinates
}

// =============================================================================
// STORE STATE
// =============================================================================

interface EditorState {
  // Canvas state
  isCanvasTransforming: boolean;
  transformedElementRef: RefObject<HTMLElement | null> | null;
  canvasElement: HTMLElement | null;

  // Iframe registry
  iframes: Map<string, RegisteredIframe>;

  // Pointer tracking
  lastPointerPosition: { x: number; y: number } | null;

  // Hover state
  hoveredNodeId: string | null;
  hoveredIframeId: string | null;
  hoveredRect: OverlayRect | null;
  hoveredElement: Element | null;

  // Selection state
  selectedNodeId: string | null;
  selectedIframeId: string | null;
  selectedRect: OverlayRect | null;
  selectedParentNodeId: string | null;
  selectedParentRect: OverlayRect | null;

  // Drag state
  isDragging: boolean;
  draggedNodeId: string | null;
  draggedIframeId: string | null;
  dragPreviewElement: HTMLElement | null;

  // Drop state
  dropTarget: DropTarget | null;

  // Logging
  logs: string[];
}

// =============================================================================
// STORE ACTIONS
// =============================================================================

interface EditorActions {
  // Canvas actions
  setIsCanvasTransforming: (transforming: boolean) => void;
  setTransformedElementRef: (ref: RefObject<HTMLElement | null>) => void;
  setCanvasElement: (element: HTMLElement | null) => void;

  // Iframe actions
  registerIframe: (iframe: RegisteredIframe) => void;
  unregisterIframe: (id: string) => void;

  // Pointer actions
  setLastPointerPosition: (position: { x: number; y: number } | null) => void;

  // Hover actions
  setHovered: (hovered: HoveredElement | null) => void;

  // Selection actions
  setSelected: (
    iframeId: string | null,
    nodeId: string | null,
    rect: OverlayRect | null,
    parentNodeId?: string | null,
    parentRect?: OverlayRect | null,
  ) => void;
  selectParent: () => void;

  // Drag actions
  setDragState: (
    dragging: boolean,
    iframeId: string | null,
    nodeId: string | null,
  ) => void;
  setDragPreviewElement: (element: HTMLElement | null) => void;

  // Drop actions
  setDropTarget: (target: DropTarget | null) => void;

  // Logging actions
  log: (msg: string) => void;

  // Reset
  reset: () => void;
}

// =============================================================================
// STORE
// =============================================================================

type EditorStore = EditorState & EditorActions;

const initialState: EditorState = {
  isCanvasTransforming: false,
  transformedElementRef: null,
  canvasElement: null,
  iframes: new Map(),
  lastPointerPosition: null,
  hoveredNodeId: null,
  hoveredIframeId: null,
  hoveredRect: null,
  hoveredElement: null,
  selectedNodeId: null,
  selectedIframeId: null,
  selectedRect: null,
  selectedParentNodeId: null,
  selectedParentRect: null,
  isDragging: false,
  draggedNodeId: null,
  draggedIframeId: null,
  dragPreviewElement: null,
  dropTarget: null,
  logs: [],
};

export const useEditorStore = create<EditorStore>((set) => ({
  ...initialState,

  // Canvas actions
  setIsCanvasTransforming: (transforming) =>
    set({ isCanvasTransforming: transforming }),

  setTransformedElementRef: (ref) => set({ transformedElementRef: ref }),

  setCanvasElement: (element) => set({ canvasElement: element }),

  // Iframe actions
  // Note: We mutate the Map directly since it doesn't need to trigger re-renders
  // Components that need iframe data access it via utils, not subscriptions
  registerIframe: (iframe) => {
    useEditorStore.getState().iframes.set(iframe.id, iframe);
  },

  unregisterIframe: (id) => {
    useEditorStore.getState().iframes.delete(id);
  },

  // Pointer actions
  setLastPointerPosition: (position) => set({ lastPointerPosition: position }),

  // Hover actions
  setHovered: (hovered) =>
    set({
      hoveredNodeId: hovered?.nodeId ?? null,
      hoveredIframeId: hovered?.iframeId ?? null,
      hoveredRect: hovered?.rect ?? null,
      hoveredElement: hovered?.element ?? null,
    }),

  // Selection actions
  setSelected: (iframeId, nodeId, rect, parentNodeId, parentRect) =>
    set({
      selectedIframeId: iframeId,
      selectedNodeId: nodeId,
      selectedRect: rect,
      selectedParentNodeId: parentNodeId ?? null,
      selectedParentRect: parentRect ?? null,
    }),

  selectParent: () => {
    const state = useEditorStore.getState();
    if (
      !state.selectedParentNodeId ||
      !state.selectedParentRect ||
      !state.transformedElementRef ||
      !state.selectedIframeId
    )
      return;

    // Use the selection API to get full parent info
    const parentInfo = getSelectionInfo(
      state.transformedElementRef,
      state.iframes,
      state.selectedIframeId,
      state.selectedParentNodeId,
    );

    if (parentInfo) {
      set({
        selectedIframeId: parentInfo.iframeId,
        selectedNodeId: parentInfo.nodeId,
        selectedRect: parentInfo.rect,
        selectedParentNodeId: parentInfo.parent?.nodeId ?? null,
        selectedParentRect: parentInfo.parent?.rect ?? null,
      });
    }
  },

  // Drag actions
  setDragState: (dragging, iframeId, nodeId) =>
    set({
      isDragging: dragging,
      draggedIframeId: iframeId,
      draggedNodeId: nodeId,
    }),

  setDragPreviewElement: (element) => set({ dragPreviewElement: element }),

  // Drop actions
  setDropTarget: (target) => set({ dropTarget: target }),

  // Logging actions
  log: (msg) =>
    set((state) => ({
      logs: [...state.logs.slice(-4), msg],
    })),

  // Reset
  reset: () => set(initialState),
}));
