import { rgbaToDataURL, thumbHashToRGBA } from 'thumbhash'

import { LRUMap } from '#utils/lru-map.js'

const CACHE_LIMIT = 500
const MAX_EDGE = 16

const cache = new LRUMap<string, string | undefined>(CACHE_LIMIT)

interface RgbaImage {
  w: number
  h: number
  rgba: Uint8Array
}

function averagePixel(
  source: RgbaImage,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
) {
  let r = 0
  let g = 0
  let b = 0
  let a = 0
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * source.w + x) * 4
      const alpha = source.rgba[i + 3]!
      r += source.rgba[i]! * alpha
      g += source.rgba[i + 1]! * alpha
      b += source.rgba[i + 2]! * alpha
      a += alpha
    }
  }
  if (a === 0) return [0, 0, 0, 0]
  return [
    Math.round(r / a),
    Math.round(g / a),
    Math.round(b / a),
    Math.round(a / ((x1 - x0) * (y1 - y0))),
  ]
}

function downscale(source: RgbaImage) {
  const scale = MAX_EDGE / Math.max(source.w, source.h)
  if (scale >= 1) return source

  const w = Math.max(1, Math.round(source.w * scale))
  const h = Math.max(1, Math.round(source.h * scale))
  const rgba = new Uint8Array(w * h * 4)

  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * source.h) / h)
    const y1 = Math.floor(((y + 1) * source.h) / h)
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * source.w) / w)
      const x1 = Math.floor(((x + 1) * source.w) / w)
      rgba.set(averagePixel(source, x0, y0, x1, y1), (y * w + x) * 4)
    }
  }

  return { w, h, rgba }
}

export function thumbhashToDataUrl(hash?: string | null) {
  if (!hash) return
  if (cache.has(hash)) return cache.get(hash)
  let dataUrl: string | undefined
  try {
    const { w, h, rgba } = downscale(
      thumbHashToRGBA(Uint8Array.from(atob(hash), (c) => c.codePointAt(0)!)),
    )
    dataUrl = rgbaToDataURL(w, h, rgba)
  } catch {
    dataUrl = undefined
  }
  cache.set(hash, dataUrl)
  return dataUrl
}

/** Inline style that paints the blur-up placeholder behind an image while it loads. */
export function thumbhashPlaceholderStyle(hash?: string | null) {
  const dataUrl = thumbhashToDataUrl(hash)
  return dataUrl ? { backgroundImage: `url(${dataUrl})` } : undefined
}
