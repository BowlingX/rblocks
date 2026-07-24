import type { CSSProperties } from 'react'

import type { OverlayRect } from '../store.js'

export function rectToStyle(rect: OverlayRect): CSSProperties {
  return {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
  }
}
