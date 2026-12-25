/*!
 * Copyright (c) David Heidrich.
 * The reactive blocks logo is not part of this package's open source license (MPL-2.0).
 * It may be used and redistributed unmodified as part of rblocks.
 */

export const BRAND_LIME_400 = '#C6F600'
export const BRAND_LIME_700 = '#758F00'
export const BRAND_PAPER = '#EDEEF1'

export const MARK_RECTS = [
  { x: 15, y: 8, width: 32.7, height: 84, rx: 11.7 },
  { x: 15, y: 8, width: 70, height: 32.7, rx: 11.7 },
] as const

export const MARK_CUT = {
  d: 'M-3.7 80.3 L80.3 -3.7',
  strokeWidth: 15.2,
} as const

export const MARK_BOUNDS = { x: 15, y: 8, width: 70, height: 84 } as const
