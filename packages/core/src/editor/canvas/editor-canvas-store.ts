import type { RefObject } from 'react'

import { createStore, type StoreApi } from 'zustand'

import type { InfiniteCanvasRef, RevealAlign, Transform } from '#ui/canvas'

import { LRUMap } from '#utils/lru-map.js'

import type { OverlayRect, SelectedElement } from '../store.js'

type Tool = 'select' | 'hand'

interface EditorCanvasState {
  tool: Tool
  /** Whether space-hold drag is temporarily active (visual-only). */
  spaceDragActive: boolean
  zoom: number
}

/** What the editor restores when a document opens again. */
interface DocumentView {
  camera?: Transform | null
  selection?: Pick<SelectedElement, 'iframeId' | 'nodeId'> | null
  expandedIds?: Set<string>
}

const REMEMBERED_VIEWS = 50

interface EditorCanvasActions {
  setTool: (tool: Tool) => void
  setSpaceDragActive: (active: boolean) => void
  zoomIn: () => void
  zoomOut: () => void
  zoomTo100: () => void
  resetView: (immediate?: boolean) => void
  fitToContent: () => void
  /** Brings a screen-space rect into the unobstructed canvas area, by default the shortest way at the current zoom. */
  scrollToRect: (rect: OverlayRect, options?: { align?: RevealAlign }) => void
}

export type EditorCanvasStore = EditorCanvasState & EditorCanvasActions

export interface EditorCanvasStoreBundle {
  store: EditorCanvasStoreApi
  /** Mutable ref; EditorCanvas binds this to the InfiniteCanvas instance. */
  canvasRef: RefObject<InfiniteCanvasRef | null>
  /** Views of recent documents, by document id. */
  views: LRUMap<string, DocumentView>
  /** The camera when the canvas last unmounted. */
  lastCamera: RefObject<Transform | null>
}

export function rememberView(
  bundle: EditorCanvasStoreBundle,
  documentId: string,
  view: DocumentView,
) {
  bundle.views.set(documentId, { ...bundle.views.get(documentId), ...view })
}

export function cameraOf(bundle: EditorCanvasStoreBundle) {
  return bundle.canvasRef.current?.getTransform() ?? bundle.lastCamera.current
}

export function createEditorCanvasStore() {
  const canvasRef: RefObject<InfiniteCanvasRef | null> = { current: null }

  const store = createStore<EditorCanvasStore>((set) => ({
    tool: 'select',
    spaceDragActive: false,
    zoom: 100,

    setTool: (tool) => {
      set({ tool, spaceDragActive: false })
      canvasRef.current?.setDragModeEnabled(tool === 'hand')
    },

    setSpaceDragActive: (active) => {
      set({ spaceDragActive: active })
    },

    zoomIn: () => {
      canvasRef.current?.zoomIn()
    },

    zoomOut: () => {
      canvasRef.current?.zoomOut()
    },

    zoomTo100: () => {
      canvasRef.current?.zoomTo(1)
    },

    resetView: (immediate) => {
      canvasRef.current?.resetView(immediate)
    },

    fitToContent: () => {
      canvasRef.current?.fitToContent()
    },

    scrollToRect: (rect, options) => {
      canvasRef.current?.revealRect(rect, options)
    },
  }))

  return {
    store,
    canvasRef,
    views: new LRUMap<string, DocumentView>(REMEMBERED_VIEWS),
    lastCamera: { current: null },
  }
}

export type EditorCanvasStoreApi = StoreApi<EditorCanvasStore>
