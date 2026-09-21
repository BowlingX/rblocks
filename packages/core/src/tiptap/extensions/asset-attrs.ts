import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { AssetImageOptions } from '#cms/assets/image-options.js'

import { assetImageOptionsSchema } from '#cms/assets/image-options-schema.js'
import { focalPointOf, objectPositionOf } from '#cms/assets/image-options.js'
import { thumbhashPlaceholderStyle } from '#cms/assets/thumbhash-placeholder.js'

export const ASSET_NODE_NAME = 'asset'

export interface AssetNodeAttrs {
  id: string | null
  kind: AssetKind
  width: number | null
  height: number | null
  thumbhash: string | null
  alt: string | null
  priority: boolean | null
  image: AssetImageOptions | null
}

export function toKind(value: unknown) {
  return value === 'image' || value === 'video' ? value : 'other'
}

export function toText(value: unknown) {
  return typeof value === 'string' ? value : null
}

export function toDimension(value: unknown) {
  const parsed = typeof value === 'string' ? Number(value) : value
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : null
}

// `true | null`, never `false`: `renderHTML` omits only nullish values, so a
// stored `false` would round-trip through HTML as the truthy string 'false'.
export function toFlag(value: unknown) {
  return value === true || value === 'true' ? true : null
}

export function toImageOptions(value: unknown) {
  // The common case, and zod's failure path costs far more than its success one.
  if (value == null) return null
  const parsed = assetImageOptionsSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

export function dataAttribute(
  key: string,
  htmlName: string,
  parse: (raw: string | null) => unknown = (raw) => raw,
) {
  return {
    default: null,
    parseHTML: (element: HTMLElement) => parse(element.getAttribute(htmlName)),
    renderHTML: (attributes: Record<string, unknown>) => {
      const value = attributes[key]
      return value == null ? {} : { [htmlName]: String(value) }
    },
  }
}

/** For attributes that are objects, which `dataAttribute` would stringify to `[object Object]`. */
export function jsonAttribute(
  key: string,
  htmlName: string,
  parse: (value: unknown) => unknown,
) {
  return {
    default: null,
    parseHTML: (element: HTMLElement) => {
      const raw = element.getAttribute(htmlName)
      if (!raw) return null
      try {
        return parse(JSON.parse(raw))
      } catch {
        return null
      }
    },
    renderHTML: (attributes: Record<string, unknown>) => {
      const value = attributes[key]
      return value == null ? {} : { [htmlName]: JSON.stringify(value) }
    },
  }
}

/** Blur-up placeholder behind the image, framed on the placement's focal point. */
export function assetImageStyle(
  thumbhash: string | null | undefined,
  image: AssetImageOptions | null,
) {
  return {
    ...thumbhashPlaceholderStyle(thumbhash),
    objectPosition: objectPositionOf(focalPointOf(image)),
  }
}

/** Never both: a lazy defer wins over the hint, wasting it. */
export function imageLoadingProps(priority: boolean | null) {
  return priority === true
    ? { fetchPriority: 'high' as const, loading: 'eager' as const }
    : { loading: 'lazy' as const }
}

/** `Node.fromJSON` and Yjs both bypass `parseHTML`, so nothing else normalises. */
export function readAssetNodeAttrs(
  raw: Record<string, unknown>,
): AssetNodeAttrs {
  // Images only, as the stored value has it, so every consumer reads alike.
  const kind = toKind(raw['kind'])
  const isImage = kind === 'image'
  return {
    id: toText(raw['id']),
    kind,
    width: toDimension(raw['width']),
    height: toDimension(raw['height']),
    thumbhash: toText(raw['thumbhash']),
    alt: toText(raw['alt']),
    priority: isImage ? toFlag(raw['priority']) : null,
    image: isImage ? toImageOptions(raw['image']) : null,
  }
}
