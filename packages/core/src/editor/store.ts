import type { RefObject } from 'react'

import { createStore, type StoreApi } from 'zustand'

import type { NodeTarget } from '#cms/document.js'
import type { RegisteredIframe } from '#frame'
import type { EditorApiMethods } from '#schema'

import {
  createApiFanout,
  type EditorApiHandles,
  registerApiHandle,
} from './canvas-controls/api-registry.js'
import { getSelectionInfo, type SelectionInfo } from './selection.js'

export interface OverlayRect {
  top: number
  left: number
  width: number
  height: number
}

export function rectsEqual(a: OverlayRect | null, b: OverlayRect | null) {
  if (a === b) return true
  if (!a || !b) return false
  return (
    a.top === b.top &&
    a.left === b.left &&
    a.width === b.width &&
    a.height === b.height
  )
}

export interface PointerPosition {
  x: number
  y: number
}

export type DropPosition = 'before' | 'after' | 'inside'
/** `horizontalReverse` runs from right to left, as a row of a right-to-left page does. */
export type LayoutDirection = 'horizontal' | 'horizontalReverse' | 'vertical'

export interface DropTarget {
  iframeId: string
  nodeId: string
  position: DropPosition
  direction: LayoutDirection
  rect: OverlayRect // Screen coordinates
  slotName?: string | null // Only present when position is 'inside' and element has data-slot
}

/**
 * How the hover was resolved: `pointer` from a canvas hit-test, `node` from a
 * node id (e.g. the structure tree). Overlay recalculation refreshes each kind
 * the way it was produced.
 */
export type HoverSource = 'pointer' | 'node'

export type HoveredElement = Pick<
  ElementAtPointResult,
  'iframeId' | 'nodeId' | 'rect' | 'element' | 'isSymbol'
> & { source?: HoverSource }

export interface SelectedElement
  extends
    Pick<SelectionInfo, 'iframeId' | 'nodeId' | 'isSymbol'>,
    Partial<Pick<SelectionInfo, 'parent'>> {
  rect: OverlayRect | null
}

export interface ElementAtPointResult {
  iframeId: string
  element: Element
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

  hoveredNodeId: string | null
  hoveredIframeId: string | null
  hoveredRect: OverlayRect | null
  hoveredElement: Element | null
  hoveredIsSymbol: boolean
  hoveredSource: HoverSource | null

  selectedNodeId: string | null
  selectedIframeId: string | null
  selectedRect: OverlayRect | null
  selectedIsSymbol: boolean
  selectedParentNodeId: string | null
  selectedParentRect: OverlayRect | null

  isDragging: boolean
  draggedNodeId: string | null
  draggedIframeId: string | null
  draggedElement: Element | null
  draggedComponentType: string | null
  draggedSymbol: { symbolId: string; name: string } | null

  dropTarget: DropTarget | null
  /** The add-component popover; `target` pins where a click inserts (else the selection decides) and outlives `open` for the exit animation. */
  addComponent: { open: boolean; target: NodeTarget | null }
  editorApiVersion: number
  renderErrorVersion: number
}

interface PointerTargetActions {
  setHovered: (hovered: HoveredElement | null) => void
  setSelected: (selected: SelectedElement | null) => void
  selectParent: () => void
}

interface DragActions {
  setDragState: (
    dragging: boolean,
    iframeId: string | null,
    nodeId: string | null,
    element?: Element | null,
  ) => void
  setDraggedComponentType: (type: string | null) => void
  setDraggedSymbol: (symbol: { symbolId: string; name: string } | null) => void
  setDraggedElement: (element: Element | null) => void
  setDropTarget: (target: DropTarget | null) => void
}

interface AddComponentActions {
  openAddComponent: (target?: NodeTarget | null) => void
  closeAddComponent: () => void
}

interface RegistryActions {
  registerEditorApiHandle: (
    nodeId: string,
    handle: EditorApiMethods,
  ) => () => void
  getEditorApiFanout: (nodeId: string) => EditorApiMethods
  registerRenderError: (nodeId: string, details: string) => () => void
  getRenderErrorDetails: (nodeId: string) => string | null
}

interface EditorActions
  extends
    PointerTargetActions,
    DragActions,
    AddComponentActions,
    RegistryActions {
  setIsCanvasTransforming: (transforming: boolean) => void
  setTransformedElementRef: (ref: RefObject<HTMLElement | null>) => void
  setCanvasElement: (element: HTMLElement | null) => void

  /** Adds a canvas frame for hit-testing and returns its removal, which also drops its selection and hover. */
  registerIframe: (iframe: RegisteredIframe) => () => void

  setLastPointerPosition: (position: PointerPosition) => void
  getLastPointerPosition: () => PointerPosition | null

  clearInteraction: () => void
  reset: () => void
}

export type EditorStore = EditorState & EditorActions

export type EditorStoreApi = StoreApi<EditorStore>

type HoveredState = Pick<
  EditorState,
  | 'hoveredNodeId'
  | 'hoveredIframeId'
  | 'hoveredRect'
  | 'hoveredElement'
  | 'hoveredIsSymbol'
  | 'hoveredSource'
>

const EMPTY_HOVERED: HoveredState = {
  hoveredNodeId: null,
  hoveredIframeId: null,
  hoveredRect: null,
  hoveredElement: null,
  hoveredIsSymbol: false,
  hoveredSource: null,
}

function toHoveredState(hovered: HoveredElement | null): HoveredState {
  if (!hovered) return EMPTY_HOVERED
  return {
    hoveredNodeId: hovered.nodeId,
    hoveredIframeId: hovered.iframeId,
    hoveredRect: hovered.rect,
    hoveredElement: hovered.element,
    hoveredIsSymbol: hovered.isSymbol,
    hoveredSource: hovered.source ?? 'pointer',
  }
}

function sameHoveredNode(prev: HoveredState, next: HoveredState) {
  return (
    prev.hoveredNodeId === next.hoveredNodeId &&
    prev.hoveredIframeId === next.hoveredIframeId &&
    prev.hoveredElement === next.hoveredElement &&
    prev.hoveredIsSymbol === next.hoveredIsSymbol &&
    prev.hoveredSource === next.hoveredSource
  )
}

type SelectedState = Pick<
  EditorState,
  | 'selectedIframeId'
  | 'selectedNodeId'
  | 'selectedRect'
  | 'selectedIsSymbol'
  | 'selectedParentNodeId'
  | 'selectedParentRect'
>

const EMPTY_SELECTED: SelectedState = {
  selectedIframeId: null,
  selectedNodeId: null,
  selectedRect: null,
  selectedIsSymbol: false,
  selectedParentNodeId: null,
  selectedParentRect: null,
}

function toSelectedState(selected: SelectedElement | null): SelectedState {
  if (!selected) return EMPTY_SELECTED
  return {
    selectedIframeId: selected.iframeId,
    selectedNodeId: selected.nodeId,
    selectedRect: selected.rect,
    selectedIsSymbol: selected.isSymbol,
    selectedParentNodeId: selected.parent?.nodeId ?? null,
    selectedParentRect: selected.parent?.rect ?? null,
  }
}

function sameSelectedNode(prev: SelectedState, next: SelectedState) {
  return (
    prev.selectedIframeId === next.selectedIframeId &&
    prev.selectedNodeId === next.selectedNodeId &&
    prev.selectedIsSymbol === next.selectedIsSymbol &&
    prev.selectedParentNodeId === next.selectedParentNodeId
  )
}

function sameDropTarget(prev: DropTarget, next: DropTarget) {
  return (
    rectsEqual(prev.rect, next.rect) &&
    prev.iframeId === next.iframeId &&
    prev.nodeId === next.nodeId &&
    prev.position === next.position &&
    prev.direction === next.direction &&
    (prev.slotName ?? null) === (next.slotName ?? null)
  )
}

function bumpEditorApiVersion(state: EditorState) {
  return { editorApiVersion: state.editorApiVersion + 1 }
}

function bumpRenderErrorVersion(state: EditorState) {
  return { renderErrorVersion: state.renderErrorVersion + 1 }
}

type SetEditorState = StoreApi<EditorStore>['setState']
type GetEditorState = StoreApi<EditorStore>['getState']

function createPointerTargetActions(
  set: SetEditorState,
  get: GetEditorState,
): PointerTargetActions {
  return {
    setHovered: (hovered) =>
      set((state) => {
        const next = toHoveredState(hovered)
        const sameRect = rectsEqual(state.hoveredRect, next.hoveredRect)
        if (sameRect && sameHoveredNode(state, next)) {
          return state
        }
        return sameRect ? { ...next, hoveredRect: state.hoveredRect } : next
      }),

    setSelected: (selected) =>
      set((state) => {
        const next = toSelectedState(selected)
        const sameRect = rectsEqual(state.selectedRect, next.selectedRect)
        const sameParentRect = rectsEqual(
          state.selectedParentRect,
          next.selectedParentRect,
        )
        if (sameRect && sameParentRect && sameSelectedNode(state, next)) {
          return state
        }
        return {
          ...next,
          selectedRect: sameRect ? state.selectedRect : next.selectedRect,
          selectedParentRect: sameParentRect
            ? state.selectedParentRect
            : next.selectedParentRect,
        }
      }),

    selectParent: () => {
      const state = get()
      if (
        !state.selectedParentNodeId ||
        !state.selectedParentRect ||
        !state.selectedIframeId
      )
        return

      const parentInfo = getSelectionInfo(
        state,
        state.selectedIframeId,
        state.selectedParentNodeId,
      )

      if (parentInfo) {
        state.setSelected(parentInfo)
      }
    },
  }
}

function createDragActions(set: SetEditorState): DragActions {
  return {
    setDragState: (dragging, iframeId, nodeId, element) =>
      set({
        isDragging: dragging,
        draggedIframeId: iframeId,
        draggedNodeId: nodeId,
        draggedElement: element ?? null,
      }),

    setDraggedComponentType: (type) => set({ draggedComponentType: type }),

    setDraggedSymbol: (symbol) => set({ draggedSymbol: symbol }),

    setDraggedElement: (element) => set({ draggedElement: element }),

    setDropTarget: (target) =>
      set((state) => {
        const prev = state.dropTarget
        if (!target || !prev) {
          return target === prev ? state : { dropTarget: target }
        }
        if (sameDropTarget(prev, target)) return state
        return {
          dropTarget: rectsEqual(prev.rect, target.rect)
            ? { ...target, rect: prev.rect }
            : target,
        }
      }),
  }
}

function createRegistryActions(set: SetEditorState): RegistryActions {
  const editorApiHandles: EditorApiHandles = new Map()
  const renderErrors = new Map<string, Set<{ details: string }>>()

  return {
    registerEditorApiHandle: (nodeId, handle) => {
      const unregister = registerApiHandle(editorApiHandles, nodeId, handle)
      set(bumpEditorApiVersion)
      return () => {
        unregister()
        set(bumpEditorApiVersion)
      }
    },

    getEditorApiFanout: (nodeId) => createApiFanout(editorApiHandles, nodeId),

    registerRenderError: (nodeId, details) => {
      const unregister = registerApiHandle(renderErrors, nodeId, { details })
      set(bumpRenderErrorVersion)
      return () => {
        unregister()
        set(bumpRenderErrorVersion)
      }
    },

    getRenderErrorDetails: (nodeId) => {
      const [first] = renderErrors.get(nodeId) ?? []
      return first?.details ?? null
    },
  }
}

function createAddComponentActions(set: SetEditorState): AddComponentActions {
  return {
    openAddComponent: (target = null) =>
      set({ addComponent: { open: true, target } }),

    closeAddComponent: () =>
      set((state) => ({
        addComponent: { ...state.addComponent, open: false },
      })),
  }
}

function createInitialState(): EditorState {
  return {
    isCanvasTransforming: false,
    transformedElementRef: null,
    canvasElement: null,
    iframes: new Map(),
    ...EMPTY_HOVERED,
    ...EMPTY_SELECTED,
    isDragging: false,
    draggedNodeId: null,
    draggedIframeId: null,
    draggedElement: null,
    draggedComponentType: null,
    draggedSymbol: null,
    dropTarget: null,
    addComponent: { open: false, target: null },
    editorApiVersion: 0,
    renderErrorVersion: 0,
  }
}

export function createEditorStore() {
  const initialState = createInitialState()
  let lastPointerPosition: PointerPosition | null = null

  return createStore<EditorStore>((set, get) => ({
    ...initialState,
    ...createPointerTargetActions(set, get),
    ...createDragActions(set),
    ...createAddComponentActions(set),
    ...createRegistryActions(set),

    setIsCanvasTransforming: (transforming) =>
      set({ isCanvasTransforming: transforming }),

    setTransformedElementRef: (ref) => set({ transformedElementRef: ref }),

    setCanvasElement: (element) => set({ canvasElement: element }),

    // Mutated directly: iframe data is read via utils, not subscriptions, so
    // it doesn't need to trigger re-renders.
    registerIframe: (iframe) => {
      get().iframes.set(iframe.id, iframe)
      return () => {
        const state = get()
        state.iframes.delete(iframe.id)
        if (state.selectedIframeId === iframe.id) state.setSelected(null)
        if (state.hoveredIframeId === iframe.id) state.setHovered(null)
      }
    },

    setLastPointerPosition: (position) => {
      lastPointerPosition = position
    },

    getLastPointerPosition: () => lastPointerPosition,

    clearInteraction: () =>
      set((state) => {
        lastPointerPosition = null
        return {
          ...initialState,
          iframes: state.iframes,
          canvasElement: state.canvasElement,
          transformedElementRef: state.transformedElementRef,
          isCanvasTransforming: state.isCanvasTransforming,
          editorApiVersion: state.editorApiVersion,
          renderErrorVersion: state.renderErrorVersion,
        }
      }),

    reset: () => {
      lastPointerPosition = null
      set(initialState)
    },
  }))
}
