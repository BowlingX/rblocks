import { getCanvasPointTransform } from '@rblocks/core/internal/editor/utils.js'
import { clamp, getRenderedScale } from '@rblocks/core/ui/canvas'

import type { Point, Rect } from '#protocol'

import type { CanvasValue } from './canvas-context.js'

const WORLD_SIZE = 100_000

/** The world the document spans, in world coordinates, centered on the world's origin. */
export const WORLD: Rect = {
  x: -WORLD_SIZE / 2,
  y: -WORLD_SIZE / 2,
  width: WORLD_SIZE,
  height: WORLD_SIZE,
}

/** The point inside the world nearest to `point`. */
export function clampedToWorld({ x, y }: Point): Point {
  return {
    x: clamp(x, WORLD.x, WORLD.x + WORLD.width),
    y: clamp(y, WORLD.y, WORLD.y + WORLD.height),
  }
}

/** A world point in the page's client coordinates, which hit tests take. */
export function clientPointOf(
  { surface }: Pick<CanvasValue, 'surface'>,
  { x, y }: Point,
): Point {
  const world = surface.transformedElementRef?.current ?? null
  const box = world?.getBoundingClientRect()
  const scale = getRenderedScale(world, box)
  return { x: (box?.left ?? 0) + x * scale, y: (box?.top ?? 0) + y * scale }
}

/** A point in the page's client coordinates in world coordinates. */
export function worldPointOf(
  { surface }: Pick<CanvasValue, 'surface'>,
  { x, y }: Point,
): Point {
  return getCanvasPointTransform(surface).toLocal(x, y)
}

/** A world rect relative to the world's top left corner. */
export function documentRect({ x, y, width, height }: Rect): Rect {
  return { x: x - WORLD.x, y: y - WORLD.y, width, height }
}
