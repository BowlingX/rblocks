import type { Size } from '@rblocks/core/ui/shared/use-container-size.js'

import { clamp } from '@rblocks/core/ui/canvas'
import { VIEWPORT_WIDTHS } from '@rblocks/core/ui/viewport-presets'

export const VIEWPORT_WIDTH = VIEWPORT_WIDTHS.desktop

/** Fallback until the topbar is measured: `--blocks-topbar-height` at a 16px root. */
export const TOOLBAR_HEIGHT = 48

export const MIN_HEIGHT = 160

export const MIN_ZOOM = 0.05

/** Hard cap on the frame; zoom takes over from there. */
export const MAX_INLINE_HEIGHT = 800

/** The initial view zooms in to the width, but never hides more than this much of the page. */
export const INITIAL_VISIBLE_FRACTION = 1 / 3

export const WIDTH_BUCKET = 32

function fitScale(containerWidth: number) {
  return Math.min(1, containerWidth / VIEWPORT_WIDTH)
}

export interface InlineFrame {
  toolbarHeight: number
}

/** As tall as the page at fit scale, up to the cap; past it the initial view zooms out. */
export function inlineHeight(
  containerWidth: number,
  contentHeight: number,
  { toolbarHeight }: InlineFrame,
) {
  // Note: We do not restrict it to maxHeight, as it seems that ChatGPT reports the wrong height as maxHeight (it reports back the current height)
  // TODO: Revisit this in the future and compare with other mcp app hosts...
  const pageHeight = contentHeight * fitScale(containerWidth)
  return clamp(
    Math.round(pageHeight) + toolbarHeight,
    MIN_HEIGHT,
    MAX_INLINE_HEIGHT,
  )
}

/** Fitted to the width and centred below the topbar, never upscaled, unless that would show less than `visibleFraction` of the page. */
export function inlinePlacement(
  { width, height }: Size,
  contentHeight: number,
  toolbarHeight: number,
  visibleFraction = 1,
) {
  const available = Math.max(height - toolbarHeight, 0)
  const scale = Math.max(
    MIN_ZOOM,
    Math.min(
      fitScale(width),
      contentHeight > 0 ? available / (contentHeight * visibleFraction) : 1,
    ),
  )
  return {
    x: (width - VIEWPORT_WIDTH * scale) / 2,
    y: toolbarHeight,
    scale,
  }
}

export interface SizeReport {
  /** Width rounded to a coarse step, so a scrollbar the host toggles in reaction to a report cannot bounce it. */
  bucket: number
  height: number
}

function widthBucket(width: number) {
  return Math.round(width / WIDTH_BUCKET)
}

export function sizeReport(
  width: number,
  contentHeight: number | null,
  ready: boolean,
  frame: InlineFrame,
): SizeReport | null {
  if (!ready || contentHeight === null || width === 0) return null
  const bucket = widthBucket(width)
  return {
    bucket,
    height: inlineHeight(bucket * WIDTH_BUCKET, contentHeight, frame),
  }
}

/** A state box is sized by its own content; its rect bottom already carries the chrome the CSS reserves above it. */
export function stateReport(width: number, bottom: number) {
  return {
    bucket: widthBucket(width),
    height: Math.max(MIN_HEIGHT, Math.ceil(bottom)),
  }
}

export function sameReport(previous: SizeReport | null, next: SizeReport) {
  return previous?.bucket === next.bucket && previous.height === next.height
}
