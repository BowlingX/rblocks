export interface PointerPosition {
  x: number
  y: number
}

let lastPointerPosition: PointerPosition | null = null

export function setLastPointerPosition(position: PointerPosition) {
  lastPointerPosition = position
}

export function getLastPointerPosition() {
  return lastPointerPosition
}

export function clearLastPointerPosition() {
  lastPointerPosition = null
}
