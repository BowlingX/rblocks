import type { RefObject } from 'react'

import { createStore, type StoreApi } from 'zustand'

import { getRenderedScale, type InfiniteCanvasRef } from '#ui/canvas'

import type { OverlayRect } from '../store.js'

import { getChromeInsets } from './chrome-insets.js'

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
  /** Scroll (and zoom if needed) to bring a screen-space rect into view. */
  scrollToRect: (rect: OverlayRect) => void
}

export type EditorCanvasStore = EditorCanvasState & EditorCanvasActions

export interface EditorCanvasStoreBundle {
  store: EditorCanvasStoreApi
  /** Mutable ref — EditorCanvas binds this to the InfiniteCanvas instance. */
  canvasRef: RefObject<InfiniteCanvasRef | null>
}

export function createEditorCanvasStore(): EditorCanvasStoreBundle {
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

    scrollToRect: (rect) => {
      const canvas = canvasRef.current
      if (!canvas?.canvasElement || !canvas.contentElement) return

      // rect is in screen coordinates (accounts for iframe offset + canvas scale).
      // Derive current transform from DOM rects (transform-origin is 0 0).
      const canvasRect = canvas.canvasElement.getBoundingClientRect()
      const contentRect = canvas.contentElement.getBoundingClientRect()
      const currentY = contentRect.top - canvasRect.top
      const contentW = canvas.contentElement.offsetWidth
      const currentScale = getRenderedScale(canvas.contentElement, contentRect)

      const { top = 0, right = 0, bottom = 0, left = 0 } = getChromeInsets()
      const safeWidth = canvasRect.width - left - right
      const safeHeight = canvasRect.height - top - bottom

      // Element dimensions in content-space (un-scaled)
      const elW = rect.width / currentScale
      const elH = rect.height / currentScale

      // Target 100% scale, but shrink to fit within the chrome-free safe area
      const newScale = Math.min(1, safeWidth / elW, safeHeight / elH)

      // Horizontal: position the document like the initial/reset state —
      // centered in the safe area, clamped to its left edge when wider.
      const centeredOffset = (safeWidth - contentW * newScale) / 2
      const offsetX = left > 0 ? Math.max(0, centeredOffset) : centeredOffset

      // Vertical: top-align the node within the safe area
      const contentElTop = (rect.top - canvasRect.top - currentY) / currentScale

      canvas.animateTo(left + offsetX, top - contentElTop * newScale, newScale)
    },
  }))

  return { store, canvasRef }
}

export type EditorCanvasStoreApi = StoreApi<EditorCanvasStore>
