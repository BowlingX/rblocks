import type { RefObject } from 'react'

import { create } from 'zustand'

import type { SelectionInfo } from './selection.js'

import { getSelectionInfo } from './selection.js'

export interface OverlayRect {
  top: number
  left: number
  width: number
  height: number
}

export type DropPosition = 'before' | 'after' | 'inside'
export type LayoutDirection = 'horizontal' | 'vertical'

export interface DropTarget {
  iframeId: string
  nodeId: string
  position: DropPosition
  direction: LayoutDirection
  rect: OverlayRect // Screen coordinates
  slotName?: string | null // Only present when position is 'inside' and element has data-slot
}

export type HoveredElement = Pick<
  ElementAtPointResult,
  'iframeId' | 'nodeId' | 'rect' | 'element' | 'isSymbol'
>

export interface SelectedElement
  extends
    Pick<SelectionInfo, 'iframeId' | 'nodeId' | 'isSymbol'>,
    Partial<Pick<SelectionInfo, 'parent'>> {
  rect: OverlayRect | null
}

export interface RegisteredIframe {
  id: string
  iframeRef: RefObject<HTMLIFrameElement | null>
}

export interface ElementAtPointResult {
  iframeId: string
  element: Element
  slotElement: Element | null
  /** The node that owns the slot (if slotElement is present) */
  slotOwnerNodeId: string | null
  nodeId: string
  docId: string | null
  symbolRefId: string | null
  rect: OverlayRect // Screen coordinates
  isSymbol: boolean
}

interface EditorState {
  // Canvas state
  isCanvasTransforming: boolean
  transformedElementRef: RefObject<HTMLElement | null> | null
  canvasElement: HTMLElement | null

  // Iframe registry
  iframes: Map<string, RegisteredIframe>

  // Pointer tracking
  lastPointerPosition: { x: number; y: number } | null

  // Hover state
  hoveredNodeId: string | null
  hoveredIframeId: string | null
  hoveredRect: OverlayRect | null
  hoveredElement: Element | null
  hoveredIsSymbol: boolean

  // Selection state
  selectedNodeId: string | null
  selectedIframeId: string | null
  selectedRect: OverlayRect | null
  selectedIsSymbol: boolean
  selectedParentNodeId: string | null
  selectedParentRect: OverlayRect | null

  // Drag state
  isDragging: boolean
  draggedNodeId: string | null
  draggedIframeId: string | null
  dragPreviewElement: HTMLElement | null

  // Drop state
  dropTarget: DropTarget | null
}

interface EditorActions {
  // Canvas actions
  setIsCanvasTransforming: (transforming: boolean) => void
  setTransformedElementRef: (ref: RefObject<HTMLElement | null>) => void
  setCanvasElement: (element: HTMLElement | null) => void

  // Iframe actions
  registerIframe: (iframe: RegisteredIframe) => void
  unregisterIframe: (id: string) => void

  // Pointer actions
  setLastPointerPosition: (position: { x: number; y: number } | null) => void

  // Hover actions
  setHovered: (hovered: HoveredElement | null) => void

  // Selection actions
  setSelected: (selected: SelectedElement | null) => void
  selectParent: () => void

  // Drag actions
  setDragState: (
    dragging: boolean,
    iframeId: string | null,
    nodeId: string | null,
  ) => void
  setDragPreviewElement: (element: HTMLElement | null) => void

  // Drop actions
  setDropTarget: (target: DropTarget | null) => void

  // Reset
  reset: () => void
}

type EditorStore = EditorState & EditorActions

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
  hoveredIsSymbol: false,
  selectedNodeId: null,
  selectedIframeId: null,
  selectedRect: null,
  selectedIsSymbol: false,
  selectedParentNodeId: null,
  selectedParentRect: null,
  isDragging: false,
  draggedNodeId: null,
  draggedIframeId: null,
  dragPreviewElement: null,
  dropTarget: null,
}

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
    useEditorStore.getState().iframes.set(iframe.id, iframe)
  },

  unregisterIframe: (id) => {
    useEditorStore.getState().iframes.delete(id)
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
      hoveredIsSymbol: hovered?.isSymbol ?? false,
    }),

  // Selection actions
  setSelected: (selected) =>
    set({
      selectedIframeId: selected?.iframeId ?? null,
      selectedNodeId: selected?.nodeId ?? null,
      selectedRect: selected?.rect ?? null,
      selectedIsSymbol: selected?.isSymbol ?? false,
      selectedParentNodeId: selected?.parent?.nodeId ?? null,
      selectedParentRect: selected?.parent?.rect ?? null,
    }),

  selectParent: () => {
    const state = useEditorStore.getState()
    if (
      !state.selectedParentNodeId ||
      !state.selectedParentRect ||
      !state.transformedElementRef ||
      !state.selectedIframeId
    )
      return

    const parentInfo = getSelectionInfo(
      state.transformedElementRef,
      state.iframes,
      state.selectedIframeId,
      state.selectedParentNodeId,
    )

    if (parentInfo) {
      state.setSelected(parentInfo)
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

  // Reset
  reset: () => set(initialState),
}))
