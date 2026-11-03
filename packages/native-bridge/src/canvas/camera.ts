import type { Transform } from '@rblocks/core/ui/canvas'

import type { Camera } from '#protocol'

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
