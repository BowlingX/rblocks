import type { EditorStore } from '../store.js'

import { getElementAtPoint } from '../utils.js'

type HitTestState = Pick<EditorStore, 'transformedElementRef' | 'iframes'>

export function hitTestAt(
  { transformedElementRef, iframes }: HitTestState,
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
