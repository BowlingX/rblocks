/*!
 * Copyright (c) David Heidrich.
 * The reactive blocks logo is not part of this package's open source license (MPL-2.0).
 * It may be used and redistributed unmodified as part of rblocks.
 */

import {
  BRAND_LIME_400,
  BRAND_LIME_700,
  BRAND_PAPER,
  MARK_BOUNDS,
  MARK_CUT,
  MARK_RECTS,
} from './geometry.js'
import { LOGO } from './wordmark.js'

interface BrandMarkOptions {
  fill: string
}

interface BrandLockupOptions {
  reactiveFill: string
  blocksFill: string
}

function dataUri(svg: string) {
  return `data:image/svg+xml;base64,${btoa(svg)}`
}

export function brandMarkSvg({ fill }: BrandMarkOptions) {
  const rects = MARK_RECTS.map(
    (rect) =>
      `<rect x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" rx="${rect.rx}"/>`,
  ).join('')

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MARK_BOUNDS.x} ${MARK_BOUNDS.y} ${MARK_BOUNDS.width} ${MARK_BOUNDS.height}" width="${MARK_BOUNDS.width}" height="${MARK_BOUNDS.height}" fill="none">`,
    '<mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">',
    '<rect width="100" height="100" fill="#fff"/>',
    `<path d="${MARK_CUT.d}" stroke="#000" stroke-width="${MARK_CUT.strokeWidth}" stroke-linecap="round"/>`,
    '</mask>',
    `<g fill="${fill}" mask="url(#cut)">${rects}</g>`,
    '</svg>',
  ].join('')
}

export function brandMarkDataUri(options: BrandMarkOptions) {
  return dataUri(brandMarkSvg(options))
}

/** The logo: "reactive", with the mark as its r, above "blocks". */
export function brandLockupSvg({
  reactiveFill,
  blocksFill,
}: BrandLockupOptions) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LOGO.width} ${LOGO.height}" width="${LOGO.width}" height="${LOGO.height}" fill="none">`,
    `<path d="${LOGO.reactive}" fill="${reactiveFill}"/>`,
    `<path d="${LOGO.blocks}" fill="${blocksFill}"/>`,
    '</svg>',
  ].join('')
}

export function brandLockupDataUri(options: BrandLockupOptions) {
  return dataUri(brandLockupSvg(options))
}

export { BRAND_LIME_400, BRAND_LIME_700, BRAND_PAPER }
