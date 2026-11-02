export const VIEWPORT_WIDTHS = {
  mobile: 375,
  tablet: 768,
  desktop: 1024,
} as const

export type ViewportPresetId = keyof typeof VIEWPORT_WIDTHS

/** The height of the viewport each preset stands for, which canvas frames give `--rblocks-viewport-height`. */
export const VIEWPORT_HEIGHTS = {
  mobile: 812,
  tablet: 1024,
  desktop: 768,
} as const satisfies Record<ViewportPresetId, number>

export interface ViewportFrame {
  viewport: ViewportPresetId
  width: number
  height: number
}

export function viewportFrame(viewport: ViewportPresetId): ViewportFrame {
  return {
    viewport,
    width: VIEWPORT_WIDTHS[viewport],
    height: VIEWPORT_HEIGHTS[viewport],
  }
}
