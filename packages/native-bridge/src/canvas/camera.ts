import { clamp, type Transform } from '@rblocks/core/ui/canvas'

import type { Camera } from '#protocol'

const GRID_SPACING = 24
const GRID_MIN_SPACING = 12
const GRID_MARGIN = GRID_MIN_SPACING * 4

function negated(value: number) {
  return value === 0 ? 0 : -value
}

/** The CSS transform of the world under `camera`. */
export function transformOf({ x, y, scale }: Camera): Transform {
  return { x: negated(x * scale), y: negated(y * scale), scale }
}

/** The camera `transform` shows the world with. */
export function cameraOf({ x, y, scale }: Transform): Camera {
  return { x: negated(x / scale), y: negated(y / scale), scale }
}

function wrapped(value: number, period: number) {
  return ((value % period) + period) % period
}

/**
 * The backdrop dot grid under `transform`: each level doubles the spacing of
 * the finer one, which fades in as it grows, so the finer spacing stays
 * between the minimum and twice of it on screen. The grid layer keeps its
 * size and spacing; `offset` pans it within one coarse spacing and scales it
 * by the zoom within the level, and `fade` is the opacity of the finer grid.
 */
export function backdropGrid({ x, y, scale }: Transform) {
  const level = Math.ceil(Math.log2(GRID_MIN_SPACING / (GRID_SPACING * scale)))
  const fine = GRID_SPACING * 2 ** level * scale
  const coarse = fine * 2
  const pan = (value: number) => wrapped(value + GRID_MARGIN, coarse)
  return {
    offset: `translate3d(${pan(x)}px, ${pan(y)}px, 0) scale(${fine / GRID_MIN_SPACING})`,
    fade: `${clamp((fine - GRID_MIN_SPACING) / GRID_MIN_SPACING, 0, 1)}`,
  }
}
