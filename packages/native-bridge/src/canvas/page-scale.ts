import type { Point, Rect } from '#protocol'

const MIN_PAGE_SCALE = 1 / 8

const SCALE_KEYS = new Set([
  'width',
  'initial-scale',
  'minimum-scale',
  'maximum-scale',
  'user-scalable',
])

/** The page scale for a camera at `cameraScale`: the power of two at or above it, between 1/8 and 1, so the frames rasterize at least as finely as they show and never finer than the device does. */
export function pageScaleFor(cameraScale: number) {
  const scale = 2 ** Math.ceil(Math.log2(cameraScale))
  return Math.min(1, Math.max(MIN_PAGE_SCALE, scale))
}

/** A rect in CSS pixels of a page at `pageScale` in web view coordinates. */
export function viewRect(
  { x, y, width, height }: Rect,
  pageScale: number,
): Rect {
  return {
    x: x * pageScale,
    y: y * pageScale,
    width: width * pageScale,
    height: height * pageScale,
  }
}

/** The scale WebKit shows the page at. It trails a new viewport scale until WebKit applied it, as does the size of what fills the viewport. */
export function shownScale() {
  return window.visualViewport?.scale ?? 1
}

/** A point in CSS pixels of a page at `pageScale` in web view coordinates. */
export function viewPoint({ x, y }: Point, pageScale: number): Point {
  return { x: x * pageScale, y: y * pageScale }
}

/** A point in web view coordinates in CSS pixels of a page at `pageScale`. */
export function cssPoint({ x, y }: Point, pageScale: number): Point {
  return { x: x / pageScale, y: y / pageScale }
}

function keyOf(entry: string) {
  return entry.split('=')[0]!.trim().toLowerCase()
}

/** The viewport of `base` at `scale`: as wide as the device at that scale, which neither the user nor a focus changes. */
export function viewportContent(base: string, scale: number) {
  const kept = base
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry && !SCALE_KEYS.has(keyOf(entry)))
  return [
    'width=device-width',
    `initial-scale=${scale}`,
    `minimum-scale=${scale}`,
    `maximum-scale=${scale}`,
    'user-scalable=no',
    ...kept,
  ].join(', ')
}

/** A viewport tag after the page's that scales the page, keeping what else the page's viewport sets; WebKit on iOS rasterizes at that scale. */
export function viewportScaler(document: Document) {
  const base =
    [...document.querySelectorAll<HTMLMetaElement>('meta[name="viewport"]')].at(
      -1,
    )?.content ?? ''
  const meta = document.createElement('meta')
  meta.name = 'viewport'
  meta.content = viewportContent(base, 1)
  document.head.append(meta)
  return {
    scale(scale: number) {
      meta.content = viewportContent(base, scale)
    },
    remove() {
      meta.remove()
    },
  }
}
