import type { FrameSurface } from '../frame-surface.js'

import { getElementAtPoint } from '../utils.js'

export function hitTestAt(
  { transformedElementRef, iframes }: FrameSurface,
  x: number,
  y: number,
  docId?: string,
) {
  if (!transformedElementRef) return null
  return getElementAtPoint(transformedElementRef, iframes, x, y, docId)
}

export function isOutsideCanvas(
  target: EventTarget | null,
  canvasElement: HTMLElement | null,
) {
  return Boolean(target) && !canvasElement?.contains?.(target as Node)
}
