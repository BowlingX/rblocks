import { clamp } from 'es-toolkit'

/** The viewport presets, widest first. */
export const VIEWPORT_PRESET_IDS = ['desktop', 'tablet', 'mobile'] as const

export type ViewportPresetId = (typeof VIEWPORT_PRESET_IDS)[number]

export const VIEWPORT_WIDTHS = {
  mobile: 375,
  tablet: 768,
  desktop: 1024,
} as const satisfies Record<ViewportPresetId, number>

/** The height of the viewport each preset stands for, which canvas frames give `--rblocks-viewport-height`. */
export const VIEWPORT_HEIGHTS = {
  mobile: 812,
  tablet: 1024,
  desktop: 768,
} as const satisfies Record<ViewportPresetId, number>

export const MIN_VIEWPORT_WIDTH = 240
export const MAX_VIEWPORT_WIDTH = 3840

/** The widths people pick from for each preset, narrowest first. */
export const COMMON_VIEWPORT_WIDTHS = {
  desktop: [1024, 1280, 1440, 1920],
  tablet: [768, 820, 834],
  mobile: [320, 375, 393, 430],
} as const satisfies Record<ViewportPresetId, readonly number[]>

export function clampViewportWidth(width: number) {
  return clamp(Math.round(width), MIN_VIEWPORT_WIDTH, MAX_VIEWPORT_WIDTH)
}

export interface ViewportFrame {
  viewport: ViewportPresetId
  width: number
  height: number
}

/** The preset a width counts as: the widest one that fits in it, else the narrowest. */
export function viewportForWidth(width: number): ViewportPresetId {
  return (
    VIEWPORT_PRESET_IDS.find((id) => width >= VIEWPORT_WIDTHS[id]) ?? 'mobile'
  )
}

export function viewportFrame(viewport: ViewportPresetId): ViewportFrame {
  return {
    viewport,
    width: VIEWPORT_WIDTHS[viewport],
    height: VIEWPORT_HEIGHTS[viewport],
  }
}
