import type { ExternalFieldSelect } from '#schema'

import { focalPointOf, outputSizeOf } from '#cms/assets/image-options.js'

import type {
  AssetDeliveryRaw,
  AssetFieldValue,
  AssetMap,
  AssetMapSource,
} from './types.js'

import { imageOptionsOf, toAssetMarkers } from './helpers.js'

function toSource(raw: AssetDeliveryRaw): AssetMapSource {
  return {
    altText: raw.altText,
    customMetadata: raw.customMetadata,
    width: raw.width,
    height: raw.height,
    kind: raw.kind,
    mimeType: raw.mimeType,
  }
}

function resolveAlt(
  raw: AssetDeliveryRaw,
  value: AssetFieldValue | undefined,
  mapped: ReturnType<AssetMap<unknown>>,
) {
  // A blank override is no override, the way the asset's own alt text is stored.
  const override = value?.alt?.trim() ? value.alt : null
  return override ?? mapped.alt ?? raw.altText ?? null
}

function projectOne(
  raw: AssetDeliveryRaw,
  value: AssetFieldValue | undefined,
  map: AssetMap<unknown> | undefined,
) {
  const mapped = map ? map(toSource(raw)) : {}
  const {
    altText: _altText,
    customMetadata: _customMetadata,
    transform: _transform,
    ...delivery
  } = raw
  const options = imageOptionsOf(value)
  return {
    ...delivery,
    ...outputSizeOf(options, raw.width, raw.height),
    focus: focalPointOf(options),
    alt: resolveAlt(raw, value, mapped),
    priority: value?.kind === 'image' && value.priority === true,
    meta: mapped.meta ?? {},
  }
}

/**
 * The post-resolve projection stored on `descriptor.select`: applies the
 * field's `map` and the value's own per-placement keys. Rows arrive parallel
 * to the stored value, so they pair by index.
 */
export function makeAssetSelect(map?: AssetMap<unknown>): ExternalFieldSelect {
  return (resolved, input) => {
    if (resolved == null) return resolved
    const values = toAssetMarkers(input as AssetFieldValue[] | null)
    return Array.isArray(resolved)
      ? resolved.map((raw, index) =>
          projectOne(raw as AssetDeliveryRaw, values[index], map),
        )
      : projectOne(resolved as AssetDeliveryRaw, values[0], map)
  }
}
