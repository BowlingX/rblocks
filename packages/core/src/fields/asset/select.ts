import type { ExternalFieldSelect } from '#schema'

import type {
  AssetDelivery,
  AssetDeliveryRaw,
  AssetMap,
  AssetMapSource,
} from './types.js'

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

function projectOne(
  raw: AssetDeliveryRaw,
  map: AssetMap<unknown> | undefined,
): AssetDelivery<unknown> {
  const mapped = map ? map(toSource(raw)) : {}
  const { altText, customMetadata: _customMetadata, ...delivery } = raw
  return {
    ...delivery,
    alt: mapped.alt ?? altText ?? null,
    meta: mapped.meta ?? {},
  }
}

/** The post-resolve projection stored on `descriptor.select`: applies the field's `map` to the resolver's raw output. */
export function makeAssetSelect(map?: AssetMap<unknown>): ExternalFieldSelect {
  return (resolved) => {
    if (resolved == null) return resolved
    return Array.isArray(resolved)
      ? resolved.map((raw) => projectOne(raw as AssetDeliveryRaw, map))
      : projectOne(resolved as AssetDeliveryRaw, map)
  }
}
