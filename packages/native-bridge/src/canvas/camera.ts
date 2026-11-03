import { clamp, type Transform } from '@rblocks/core/ui/canvas'

import type { Camera } from '#protocol'

const GRID_SPACING = 24
const GRID_MIN_SPACING = 12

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

/**
 * The CSS variables of the backdrop dot grid under `transform`: each level
 * doubles the spacing of the finer one, which fades in as it grows, so the
 * finer spacing stays between the minimum and twice of it on screen.
 */
export function backdropGrid({ x, y, scale }: Transform) {
  const level = Math.ceil(Math.log2(GRID_MIN_SPACING / (GRID_SPACING * scale)))
  const fine = GRID_SPACING * 2 ** level * scale
  const opacity = clamp((fine - GRID_MIN_SPACING) / GRID_MIN_SPACING, 0, 1)
  return {
    '--grid-fine': `${fine}px`,
    '--grid-fine-opacity': `${opacity}`,
    '--grid-x': `${x}px`,
    '--grid-y': `${y}px`,
  }
}
