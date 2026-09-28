import type { RefObject } from 'react'

import { createStore, type StoreApi } from 'zustand'

import type { InfiniteCanvasRef, RevealAlign } from '#ui/canvas'

import type { OverlayRect } from '../store.js'

type Tool = 'select' | 'hand'

interface EditorCanvasState {
  tool: Tool
  /** Whether space-hold drag is temporarily active (visual-only). */
  spaceDragActive: boolean
  zoom: number
}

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
  /** Mutable ref — EditorCanvas binds this to the InfiniteCanvas instance. */
  canvasRef: RefObject<InfiniteCanvasRef | null>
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

  return { store, canvasRef }
}

export type EditorCanvasStoreApi = StoreApi<EditorCanvasStore>
