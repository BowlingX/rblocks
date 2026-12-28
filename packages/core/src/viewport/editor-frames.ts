import { uniq } from 'es-toolkit'

import { DEVICE_WIDTHS } from './device-presets.js'
import {
  clampViewportWidth,
  VIEWPORT_HEIGHTS,
  VIEWPORT_PRESET_IDS,
  VIEWPORT_WIDTHS,
  type ViewportFrame,
  viewportForWidth,
  type ViewportPresetId,
} from './viewport-sizes.js'

export type FrameRole = 'primary' | 'secondary'

/** A canvas frame by its id and the width its page renders at. */
export interface FrameSize {
  id: string
  width: number
}

export interface EditorFrame extends FrameSize, ViewportFrame {
  role: FrameRole
  /** The id of its `FrameSize`; `id` names it in the page. */
  sizeId: string
}

export const DEFAULT_FRAMES = [
  { id: 'page-1', width: 1024 },
  { id: 'page-2', width: 375 },
] as const satisfies readonly FrameSize[]

/** The most frames a canvas shows. */
export const MAX_FRAMES = 3

/**
 * The canvas frames with the viewport their width stands for, in render order; the first is the primary one.
 * `idPrefix` keeps the ids of several canvases on a page apart.
 */
export function editorFrameList(
  sizes: readonly FrameSize[],
  idPrefix = '',
): EditorFrame[] {
  return sizes.map(({ id, width }, index) => {
    const viewport = viewportForWidth(width)
    return {
      role: index === 0 ? 'primary' : 'secondary',
      id: `${idPrefix}${id}`,
      sizeId: id,
      viewport,
      width,
      height: VIEWPORT_HEIGHTS[viewport],
    }
  })
}

/** The viewports the canvas shows in no frame, widest first; none once it is full. */
export function missingViewports(
  sizes: readonly FrameSize[],
): readonly ViewportPresetId[] {
  if (sizes.length >= MAX_FRAMES) return []
  return VIEWPORT_PRESET_IDS.filter((id) =>
    sizes.every(({ width }) => viewportForWidth(width) !== id),
  )
}

/** Adds a frame of the viewport's usual width before the first narrower one, unless the canvas is full. */
export function withFrame(
  sizes: readonly FrameSize[],
  viewport: ViewportPresetId,
): readonly FrameSize[] {
  const id = Array.from({ length: MAX_FRAMES }, (_, i) => `page-${i + 1}`).find(
    (free) => sizes.every((size) => size.id !== free),
  )
  if (sizes.length >= MAX_FRAMES || !id) return sizes
  const width = VIEWPORT_WIDTHS[viewport]
  const narrower = sizes.findIndex((size) => size.width < width)
  return sizes.toSpliced(narrower < 0 ? sizes.length : narrower, 0, {
    id,
    width,
  })
}

/** Gives the frame another width within the limits; every frame keeps its place. */
export function withFrameWidth(
  sizes: readonly FrameSize[],
  id: string,
  width: number,
): readonly FrameSize[] {
  return sizes.map((size) =>
    size.id === id ? { id, width: clampViewportWidth(width) } : size,
  )
}

/**
 * The width a frame drags to: a device's or another frame's, where it is at most `reach` away and twice as close as the
 * next one, which leaves room between devices of similar widths.
 */
export function snappedFrameWidth(
  sizes: readonly FrameSize[],
  id: string,
  width: number,
  reach: number,
) {
  const others = sizes.filter((size) => size.id !== id)
  const distance = (target: number) => Math.abs(target - width)
  const [nearest = width, next = Infinity] = uniq([
    ...DEVICE_WIDTHS,
    ...others.map((other) => other.width),
  ]).toSorted((a, b) => distance(a) - distance(b))
  const snaps = distance(nearest) <= Math.min(reach, distance(next) / 2)
  return clampViewportWidth(snaps ? nearest : width)
}

/** Takes a frame away; the last one stays. */
export function withoutFrame(
  sizes: readonly FrameSize[],
  id: string,
): readonly FrameSize[] {
  return sizes.length > 1 ? sizes.filter((size) => size.id !== id) : sizes
}
