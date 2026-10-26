'use client'

import { createContext, use } from 'react'

/**
 * Where a component renders: `canvas` in the editor's canvas frames,
 * `component-preview` in the thumbnails of the component list, `preview` in
 * the editor's preview, and `live` everywhere else.
 */
export type RenderSurface = 'canvas' | 'component-preview' | 'preview' | 'live'

export const RenderSurfaceContext = createContext<RenderSurface>('live')

/**
 * The surface the calling component renders on. Server Components have no
 * context and always render as `live`; frames also name their surface in the
 * `data-rblocks-surface` attribute of their `<html>`, for CSS.
 *
 *     const surface = useRenderSurface()
 */
export function useRenderSurface() {
  return use(RenderSurfaceContext)
}

/**
 * Whether the calling component renders inside the editor, on its canvas or
 * in a component thumbnail, where reveal-on-scroll and autoplay effects should
 * show their end state.
 */
export function useIsEditing() {
  const surface = useRenderSurface()
  return surface === 'canvas' || surface === 'component-preview'
}
