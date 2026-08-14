import {
  displayOrientation,
  focalPointInOutput,
} from '#ui/image-editor/image-transform.js'

import type { AssetImageOptions } from './image-options.js'

import { cropCenter, toEditorValue } from './image-options.js'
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

  if (options.crop) segments.push(crop(value.crop, cropCenter(value.crop)))
  if (options.smartFocus) segments.push(gravitySmart())
  else if (options.focus) segments.push(gravityFocus(focalPointInOutput(value)))

  const orientation = displayOrientation(value)
  if (orientation.rotate !== 0) segments.push(rotate(orientation.rotate))
  if (orientation.flipH || orientation.flipV) {
    segments.push(flip(orientation.flipH, orientation.flipV))
  }

  return segments.join('/')
}

/** Identity of one delivered rendition set: an asset plus its edit chain. */
export function assetVariantKey(id: string, transform?: string | null) {
  return transform ? `${id}|${transform}` : id
}
