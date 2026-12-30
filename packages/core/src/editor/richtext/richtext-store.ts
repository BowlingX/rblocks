import type * as Y from 'yjs'

import { createStore, type StoreApi } from 'zustand'

import type { RichTextNodeClasses, SingleBlockConfig } from '#schema'

import { type OverlayRect, rectsEqual } from '../store.js'

export interface RichTextHoverState {
  iframeId: string | null
  nodeId: string | null
  fieldPath: string | null
  rect: OverlayRect | null
}

export interface RichTextEditingState {
  hoveredRichText: RichTextHoverState

  isEditing: boolean
  iframeId: string | null
  nodeId: string | null
  fieldPath: string | null
  // Position in CANVAS coordinates (not screen)
  canvasPosition: { x: number; y: number } | null
  dimensions: { width: number; height: number } | null
  fragment: Y.XmlFragment | null
  nodeClasses: RichTextNodeClasses | null
  // null = multi-block allowed
  singleBlock: SingleBlockConfig | null
  /** Holds the controls on the edited content, in canvas coordinates. */
  controlsLayer: HTMLElement | null
}

interface RichTextEditingActions {
  setRichTextHovered: (hover: RichTextHoverState | null) => void
  startEditing: (params: {
    iframeId: string
    nodeId: string
    fieldPath: string
    fragment: Y.XmlFragment
    nodeClasses?: RichTextNodeClasses
    singleBlock?: SingleBlockConfig
  }) => void
  stopEditing: () => void
  setControlsLayer: (layer: HTMLElement | null) => void
  updatePosition: (
    pos: { x: number; y: number },
    dims: { width: number; height: number },
  ) => void
}

export type RichTextEditingStore = RichTextEditingState & RichTextEditingActions

export type RichTextEditingStoreApi = StoreApi<RichTextEditingStore>

const initialHoverState: RichTextHoverState = {
  iframeId: null,
  nodeId: null,
  fieldPath: null,
  rect: null,
}

const initialState: RichTextEditingState = {
  hoveredRichText: initialHoverState,
  isEditing: false,
  iframeId: null,
  nodeId: null,
  fieldPath: null,
  canvasPosition: null,
  dimensions: null,
  fragment: null,
  nodeClasses: null,
  singleBlock: null,
  controlsLayer: null,
}

export function createRichTextEditingStore() {
  return createStore<RichTextEditingStore>((set) => ({
    ...initialState,

    setRichTextHovered: (hover) =>
      set((state) => {
        const next = hover ?? initialHoverState
        const prev = state.hoveredRichText
        const sameRect = rectsEqual(prev.rect, next.rect)
        if (
          sameRect &&
          prev.iframeId === next.iframeId &&
          prev.nodeId === next.nodeId &&
          prev.fieldPath === next.fieldPath
        ) {
          return state
        }
        return {
          hoveredRichText: sameRect ? { ...next, rect: prev.rect } : next,
        }
      }),

    startEditing: (params) =>
      set({
        isEditing: true,
        iframeId: params.iframeId,
        nodeId: params.nodeId,
        fieldPath: params.fieldPath,
        fragment: params.fragment,
        nodeClasses: params.nodeClasses ?? null,
        singleBlock: params.singleBlock ?? null,
        hoveredRichText: initialHoverState,
      }),

    stopEditing: () => set(initialState),

    setControlsLayer: (controlsLayer) => set({ controlsLayer }),

    updatePosition: (pos, dims) =>
      set({
        canvasPosition: pos,
        dimensions: dims,
      }),
  }))
}
