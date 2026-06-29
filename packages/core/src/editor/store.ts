import type { RefObject } from 'react'

import { create } from 'zustand'

import { getSelectionInfo, type SelectionInfo } from './selection.js'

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
  isCanvasTransforming: boolean
  transformedElementRef: RefObject<HTMLElement | null> | null
  canvasElement: HTMLElement | null

  iframes: Map<string, RegisteredIframe>

  lastPointerPosition: { x: number; y: number } | null

  hoveredNodeId: string | null
  hoveredIframeId: string | null
  hoveredRect: OverlayRect | null
  hoveredElement: Element | null
  hoveredIsSymbol: boolean

  selectedNodeId: string | null
  selectedIframeId: string | null
  selectedRect: OverlayRect | null
  selectedIsSymbol: boolean
  selectedParentNodeId: string | null
  selectedParentRect: OverlayRect | null

  isDragging: boolean
  draggedNodeId: string | null
  draggedIframeId: string | null
  draggedComponentType: string | null
  draggedSymbol: { symbolId: string; name: string } | null
  dragPreviewElement: HTMLElement | null

  dropTarget: DropTarget | null
}

interface EditorActions {
  setIsCanvasTransforming: (transforming: boolean) => void
  setTransformedElementRef: (ref: RefObject<HTMLElement | null>) => void
  setCanvasElement: (element: HTMLElement | null) => void

  registerIframe: (iframe: RegisteredIframe) => void
  unregisterIframe: (id: string) => void

  setLastPointerPosition: (position: { x: number; y: number } | null) => void

  setHovered: (hovered: HoveredElement | null) => void

  setSelected: (selected: SelectedElement | null) => void
  selectParent: () => void

  setDragState: (
    dragging: boolean,
    iframeId: string | null,
    nodeId: string | null,
  ) => void
  setDraggedComponentType: (type: string | null) => void
  setDraggedSymbol: (symbol: { symbolId: string; name: string } | null) => void
  setDragPreviewElement: (element: HTMLElement | null) => void

  setDropTarget: (target: DropTarget | null) => void

  clearInteraction: () => void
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
  draggedComponentType: null,
  draggedSymbol: null,
  dragPreviewElement: null,
  dropTarget: null,
}

export const useEditorStore = create<EditorStore>((set) => ({
  ...initialState,

  setIsCanvasTransforming: (transforming) =>
    set({ isCanvasTransforming: transforming }),

  setTransformedElementRef: (ref) => set({ transformedElementRef: ref }),

  setCanvasElement: (element) => set({ canvasElement: element }),

  // Note: We mutate the Map directly since it doesn't need to trigger re-renders
  // Components that need iframe data access it via utils, not subscriptions
  registerIframe: (iframe) => {
    useEditorStore.getState().iframes.set(iframe.id, iframe)
  },

  unregisterIframe: (id) => {
    useEditorStore.getState().iframes.delete(id)
  },

  setLastPointerPosition: (position) => set({ lastPointerPosition: position }),

  setHovered: (hovered) =>
    set({
      hoveredNodeId: hovered?.nodeId ?? null,
      hoveredIframeId: hovered?.iframeId ?? null,
      hoveredRect: hovered?.rect ?? null,
      hoveredElement: hovered?.element ?? null,
      hoveredIsSymbol: hovered?.isSymbol ?? false,
    }),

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

  setDragState: (dragging, iframeId, nodeId) =>
    set({
      isDragging: dragging,
      draggedIframeId: iframeId,
      draggedNodeId: nodeId,
    }),

  setDraggedComponentType: (type) => set({ draggedComponentType: type }),

  setDraggedSymbol: (symbol) => set({ draggedSymbol: symbol }),

  setDragPreviewElement: (element) => set({ dragPreviewElement: element }),

  setDropTarget: (target) => set({ dropTarget: target }),

  clearInteraction: () =>
    set((state) => ({
      ...initialState,
      iframes: state.iframes,
      canvasElement: state.canvasElement,
      transformedElementRef: state.transformedElementRef,
      isCanvasTransforming: state.isCanvasTransforming,
    })),

  reset: () => set(initialState),
}))
