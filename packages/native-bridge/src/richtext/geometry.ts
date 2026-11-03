import type { Point, Rect } from '#protocol'

export function containsPoint({ x, y, width, height }: Rect, point: Point) {
  return (
    point.x >= x &&
    point.x <= x + width &&
    point.y >= y &&
    point.y <= y + height
  )
}
