'use client'

import { useEffect } from 'react'

const ZOOM_RANGE = { min: 0.1, max: 10 } as const

const SCALE_KEYS = new Set([
  'width',
  'initial-scale',
  'minimum-scale',
  'maximum-scale',
  'user-scalable',
])

function keyOf(entry: string) {
  return entry.split('=')[0]!.trim().toLowerCase()
}

/**
 * The viewport of `base` that the web view zooms across `ZOOM_RANGE`, keeping what else `base` sets. It is not
 * user scalable, so that WebKit zooms to no field it focuses; native ignores that limit for pinches.
 */
export function viewportContent(base: string) {
  const kept = base
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry && !SCALE_KEYS.has(keyOf(entry)))
  return [
    'width=device-width',
    'initial-scale=1',
    `minimum-scale=${ZOOM_RANGE.min}`,
    `maximum-scale=${ZOOM_RANGE.max}`,
    'user-scalable=no',
    ...kept,
  ].join(', ')
}

/** Adds a viewport tag after the page's that lets the web view zoom the canvas across `ZOOM_RANGE`. */
export function useCanvasViewport() {
  useEffect(() => {
    const base =
      [
        ...document.querySelectorAll<HTMLMetaElement>('meta[name="viewport"]'),
      ].at(-1)?.content ?? ''
    const meta = document.createElement('meta')
    meta.name = 'viewport'
    meta.content = viewportContent(base)
    document.head.append(meta)
    return () => meta.remove()
  }, [])
}
