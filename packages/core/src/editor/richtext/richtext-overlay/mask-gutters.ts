/** A field's box in the coordinates the mask is placed in. */
export interface MaskBox {
  top: number
  left: number
  width: number
  height: number
}

/** The boxes around a field that take clicks and touches outside it: top, bottom, left and right. */
export function maskGutters({ top, left, width, height }: MaskBox) {
  return [
    { top: 0, left: 0, right: 0, height: Math.max(top, 0) },
    { top: top + height, left: 0, right: 0, bottom: 0 },
    { top, left: 0, width: Math.max(left, 0), height },
    { top, left: left + width, right: 0, height },
  ]
}
