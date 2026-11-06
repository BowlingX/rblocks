'use client'

import { createContext, type RefObject, use } from 'react'

import type { RegisteredIframe } from '@rblocks/core/frame'
import type { FrameSurface } from '@rblocks/core/internal/editor/frame-surface.js'
import type { EditorFrame } from '@rblocks/core/viewport'

import type { CanvasStore } from './canvas-store.js'

export interface CanvasValue {
  /** The frames in render order. */
  frames: readonly EditorFrame[]
  store: CanvasStore
  /** What hit tests and measures read: the scaled world and the registered frames. */
  surface: FrameSurface
  /** Adds a frame to the surface; returns its removal. */
  register: (frame: RegisteredIframe) => () => void
  /** The element of each frame on the canvas, sized as the frame is. */
  placements: ReadonlyMap<string, HTMLElement>
  /** Adds the element of a frame; returns its removal. */
  place: (frameId: string, element: HTMLElement) => () => void
  /** The canvas element: the world as a document, or the web view's box where the world follows native's camera. */
  rootRef: RefObject<HTMLDivElement | null>
}

export const CanvasContext = createContext<CanvasValue | null>(null)

/** The canvas of the nearest `NativeCanvas`. */
export function useCanvas() {
  const value = use(CanvasContext)
  if (!value) throw new Error('useCanvas must be used within NativeCanvas')
  return value
}
