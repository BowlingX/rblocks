import type { Transform } from '@rblocks/core/ui/canvas'

import type { Camera } from '#protocol'

function negated(value: number) {
  return value === 0 ? 0 : -value
}

/** The CSS transform of the world under `camera`, on a page at `pageScale` web view points per CSS pixel. */
export function transformOf(
  { x, y, scale }: Camera,
  pageScale: number,
): Transform {
  const cssScale = scale / pageScale
  return { x: negated(x * cssScale), y: negated(y * cssScale), scale: cssScale }
}

/** The camera `transform` shows the world with, on a page at `pageScale` web view points per CSS pixel. */
export function cameraOf(
  { x, y, scale }: Transform,
  pageScale: number,
): Camera {
  return {
    x: negated(x / scale),
    y: negated(y / scale),
    scale: scale * pageScale,
  }
}
