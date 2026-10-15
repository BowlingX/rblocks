import { displayOrientation } from '#ui/image-editor/image-transform.js'

import type { AssetImageOptions } from './image-options.js'

import { cropCenter, focalPointOf, toEditorValue } from './image-options.js'
import { crop, flip, gravityFocus, gravitySmart, rotate } from './imgproxy.js'

/**
 * Compiles per-value image options into an imgproxy option chain, empty when
 * nothing was edited. The crop's centre is in source fractions and the global
 * focus point in output fractions, because imgproxy crops before it rotates.
 */
export function imageEditOptions(options?: AssetImageOptions | null) {
  if (!options) return ''
  const value = toEditorValue(options)
  const segments: string[] = []

  const focus = focalPointOf(options)
  if (options.crop) segments.push(crop(value.crop, cropCenter(value.crop)))
  if (options.smartFocus) segments.push(gravitySmart())
  else if (focus) segments.push(gravityFocus(focus))

  const orientation = displayOrientation(value)
  if (orientation.rotate !== 0) segments.push(rotate(orientation.rotate))
  if (orientation.flipH || orientation.flipV) {
    segments.push(flip(orientation.flipH, orientation.flipV))
  }

  return segments.join('/')
}

/** Identity of one delivered rendition set: an asset plus its edit chain. */
/** Postgres returns ids lowercased, so a stored uppercase id keys the same row. */
export function assetVariantKey(id: string, transform?: string | null) {
  const key = id.toLowerCase()
  return transform ? `${key}|${transform}` : key
}
