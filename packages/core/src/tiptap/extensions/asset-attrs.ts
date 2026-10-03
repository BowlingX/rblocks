import type * as z from 'zod'

import { isPlainObject } from 'es-toolkit'

import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { assetNodePlacementSchema } from '#fields/asset/placement-schema.js'
import type { AssetMetadataOverride } from '#fields/asset/types.js'

import { toAnchor } from '#cms/assets/anchor.js'
import { assetImageOptionsSchema } from '#cms/assets/image-options-schema.js'
import { isOverrideValue } from '#fields/asset/overrides.js'

export const ASSET_NODE_NAME = 'asset'

export interface AssetNodeAttrs extends Required<
  z.output<typeof assetNodePlacementSchema>
> {
  id: string | null
  kind: AssetKind
}

export function toKind(value: unknown) {
  return value === 'image' || value === 'video' ? value : 'other'
}

export function toText(value: unknown) {
  return typeof value === 'string' ? value : null
}

/** `false` hides the caption; HTML carries it as an empty attribute. */
export function toCaption(value: unknown) {
  return value === false || value === '' ? false : toText(value)
}

// `true | null`, never `false`: `renderHTML` omits only nullish values, so a
// stored `false` would round-trip through HTML as the truthy string 'false'.
export function toFlag(value: unknown) {
  return value === true || value === 'true' ? true : null
}

/** A tri-state attribute: on, off, or `null` for unset. */
export function toSwitch(value: unknown) {
  if (value === true || value === 'true') return true
  if (value === false || value === 'false') return false
  return null
}

export function toImageOptions(value: unknown) {
  // The common case, and zod's failure path costs far more than its success one.
  if (value == null) return null
  const parsed = assetImageOptionsSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

/** Keeps the scalar entries; an override with none left is no override. */
export function toOverrides(value: unknown) {
  if (!isPlainObject(value)) return null
  const entries = Object.entries(value).filter(([, entry]) =>
    isOverrideValue(entry),
  )
  if (entries.length === 0) return null
  return Object.fromEntries(entries) as AssetMetadataOverride
}

export function dataAttribute(
  key: string,
  htmlName: string,
  parse: (raw: string | null) => unknown = (raw) => raw,
  render: (value: unknown) => string = String,
) {
  return {
    default: null,
    parseHTML: (element: HTMLElement) => parse(element.getAttribute(htmlName)),
    renderHTML: (attributes: Record<string, unknown>) => {
      const value = attributes[key]
      return value == null ? {} : { [htmlName]: render(value) }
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
    alt: toText(raw['alt']),
    caption: toCaption(raw['caption']),
    priority: isImage ? toFlag(raw['priority']) : null,
    image: isImage ? toImageOptions(raw['image']) : null,
    watermark: isImage ? toSwitch(raw['watermark']) : null,
    watermarkPosition: isImage ? toAnchor(raw['watermarkPosition']) : null,
    metadata: isImage ? toOverrides(raw['metadata']) : null,
  }
}
