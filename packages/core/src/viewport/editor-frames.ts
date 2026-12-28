import {
  VIEWPORT_HEIGHTS,
  type ViewportFrame,
  viewportForWidth,
} from './viewport-sizes.js'

export type FrameRole = 'primary' | 'secondary'

/** A canvas frame by its id and the width its page renders at. */
export interface FrameSize {
  id: string
  width: number
}

export interface EditorFrame extends FrameSize, ViewportFrame {
  role: FrameRole
}

export const DEFAULT_FRAMES = [
  { id: 'page-1', width: 1024 },
  { id: 'page-2', width: 375 },
] as const satisfies readonly FrameSize[]

/** The canvas frames with the viewport their width stands for, in render order; the first is the primary one. */
export function editorFrameList(sizes: readonly FrameSize[]): EditorFrame[] {
  return sizes.map(({ id, width }, index) => {
    const viewport = viewportForWidth(width)
    return {
      role: index === 0 ? 'primary' : 'secondary',
      id,
      viewport,
      width,
      height: VIEWPORT_HEIGHTS[viewport],
    }
  })
}
