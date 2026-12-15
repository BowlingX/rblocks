import type { ScreenRect, Transform } from '@rblocks/core/ui/canvas'

import type { Camera, Rect } from '#protocol'

function negated(value: number) {
  return value === 0 ? 0 : -value
}

/** The transform from world to web view coordinates under `camera`. */
export function transformOf({ x, y, scale }: Camera): Transform {
  return { x: negated(x * scale), y: negated(y * scale), scale }
}

/** The camera a transform from world to web view coordinates shows the world with. */
export function cameraOf({ x, y, scale }: Transform): Camera {
  return { x: negated(x / scale), y: negated(y / scale), scale }
}

/** A world rect in web view coordinates under `transform`. */
export function screenRectOf(
  { x, y, width, height }: Rect,
  transform: Transform,
): ScreenRect {
  return {
    left: x * transform.scale + transform.x,
    top: y * transform.scale + transform.y,
    width: width * transform.scale,
    height: height * transform.scale,
  }
}

/** A camera native showed, as a transform, with what names its paint. */
export interface CameraPaint {
  transform: Transform
  generation: number
  pageScale: number
}

/** Whether the web view's page scale `scale` is the one a camera came with. */
export function hasPageScale(scale: number, wanted: number) {
  return Math.abs(scale - wanted) <= 0.0005 * Math.max(1, wanted)
}

/** The CSS transform that shows `transform` under a page scale, which magnifies the page once more. */
export function cameraStyle({ x, y, scale }: Transform, pageScale: number) {
  return `translate(${x / pageScale}px, ${y / pageScale}px) scale(${scale / pageScale})`
}

/** The CSS transform of the marker, whose layer native reads the generation and the page scale from. */
export function markerStyle(generation: number, pageScale: number) {
  return `translate(${generation}px, ${pageScale}px)`
}
