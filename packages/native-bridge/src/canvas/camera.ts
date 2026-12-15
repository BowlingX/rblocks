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

/** The CSS transform that shows the world with `camera`. */
export function cameraStyle(camera: Camera) {
  const { x, y, scale } = transformOf(camera)
  return `translate(${x}px, ${y}px) scale(${scale})`
}

/** The CSS transform of the marker, whose layer native reads the generation from. */
export function markerStyle(generation: number) {
  return `translateX(${generation}px)`
}
