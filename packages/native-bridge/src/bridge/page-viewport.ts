'use client'

import { useEffect } from 'react'

export interface ZoomRange {
  min: number
  max: number
}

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
 * The viewport of `base` that the web view zooms from `min` to `max`, keeping what else `base` sets. It is not user
 * scalable, so that WebKit zooms to no field it focuses.
 */
export function viewportContent(base: string, { min, max }: ZoomRange) {
  const kept = base
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry && !SCALE_KEYS.has(keyOf(entry)))
  return [
    'width=device-width',
    'initial-scale=1',
    `minimum-scale=${min}`,
    `maximum-scale=${max}`,
    'user-scalable=no',
    ...kept,
  ].join(', ')
}

/** Adds a viewport tag after the page's that lets the web view zoom it from `min` to `max` alone. */
export function usePageViewport({ min, max }: ZoomRange) {
  useEffect(() => {
    const base =
      [
        ...document.querySelectorAll<HTMLMetaElement>('meta[name="viewport"]'),
      ].at(-1)?.content ?? ''
    const meta = document.createElement('meta')
    meta.name = 'viewport'
    meta.content = viewportContent(base, { min, max })
    document.head.append(meta)
    return () => meta.remove()
  }, [min, max])
}
