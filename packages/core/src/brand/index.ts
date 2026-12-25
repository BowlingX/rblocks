import {
  BRAND_LIME_400,
  BRAND_LIME_700,
  BRAND_PAPER,
  MARK_BOUNDS,
  MARK_CUT,
  MARK_RECTS,
} from './geometry.js'
import { LOCKUPS, WORD_SCALE } from './wordmark.js'

interface BrandMarkOptions {
  fill: string
}

interface BrandLockupOptions {
  markFill: string
  wordFill: string
}

function markShapes(fill: string) {
  const rects = MARK_RECTS.map(
    (rect) =>
      `<rect x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" rx="${rect.rx}"/>`,
  ).join('')

  return [
    '<mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">',
    '<rect width="100" height="100" fill="#fff"/>',
    `<path d="${MARK_CUT.d}" stroke="#000" stroke-width="${MARK_CUT.strokeWidth}" stroke-linecap="round"/>`,
    '</mask>',
    `<g fill="${fill}" mask="url(#cut)">${rects}</g>`,
  ].join('')
}

function dataUri(svg: string) {
  return `data:image/svg+xml;base64,${btoa(svg)}`
}

export function brandMarkSvg({ fill }: BrandMarkOptions) {
  const { x, y, width, height } = MARK_BOUNDS

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}" width="${width}" height="${height}" fill="none">${markShapes(fill)}</svg>`
}

export function brandMarkDataUri(options: BrandMarkOptions) {
  return dataUri(brandMarkSvg(options))
}

/** The horizontal lockup: the mark beside the words "reactive blocks". */
export function brandLockupSvg({ markFill, wordFill }: BrandLockupOptions) {
  const { width, height, mark, words } = LOCKUPS.horizontal
  const paths = words
    .map(
      ({ d, x, y }) =>
        `<path d="${d}" transform="translate(${x} ${y}) scale(${WORD_SCALE})"/>`,
    )
    .join('')

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" fill="none">`,
    `<g transform="translate(${mark.x} ${mark.y})">${markShapes(markFill)}</g>`,
    `<g fill="${wordFill}">${paths}</g>`,
    '</svg>',
  ].join('')
}

export function brandLockupDataUri(options: BrandLockupOptions) {
  return dataUri(brandLockupSvg(options))
}

export { BRAND_LIME_400, BRAND_LIME_700, BRAND_PAPER }
