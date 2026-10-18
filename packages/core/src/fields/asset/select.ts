import { pick } from 'es-toolkit'

import type {
  AssetOverridesMeta,
  ExternalFieldSelect,
  RichTextAssetsMeta,
} from '#schema'

import { focalPointOf, outputSizeOf } from '#cms/assets/image-options.js'
import { diagnostics } from '#observability'

import type {
  AssetDeliveryRaw,
  AssetFieldValue,
  AssetMap,
  AssetMapSource,
} from './types.js'

import {
  imageOptionsOf,
  MAP_PLACEMENT_KEYS,
  toAssetMarkers,
} from './helpers.js'
import { effectiveMetadata } from './overrides.js'

type ErasedAssetMap = NonNullable<RichTextAssetsMeta['map']>

export interface AssetProjection {
  map?: ErasedAssetMap
  overrides?: Pick<AssetOverridesMeta, 'keys'>
}

const NO_KEYS: readonly string[] = []

function toSource(
  raw: AssetDeliveryRaw,
  value: AssetFieldValue | null | undefined,
  overrides: AssetProjection['overrides'],
): AssetMapSource {
  return {
    id: raw.id,
    placement: value ? pick(value, MAP_PLACEMENT_KEYS) : {},
    altText: raw.altText,
    caption: raw.caption,
    customMetadata: effectiveMetadata(
      raw.customMetadata,
      value?.kind === 'image' ? value.metadata : null,
      overrides?.keys ?? NO_KEYS,
    ),
    width: raw.width,
    height: raw.height,
    kind: raw.kind,
    mimeType: raw.mimeType,
  }
}

const warnedMaps = new WeakSet<ErasedAssetMap>()

function applyMap(
  map: ErasedAssetMap | undefined,
  source: AssetMapSource,
): ReturnType<AssetMap<unknown>> {
  if (!map) return {}
  try {
    return (map as AssetMap<unknown>)(source)
  } catch (error) {
    if (!warnedMaps.has(map)) {
      warnedMaps.add(map)
      diagnostics.warn({ err: error }, 'Asset map failed; ignoring its result')
    }
    return {}
  }
}

function resolveAlt(
  raw: AssetDeliveryRaw,
  value: AssetFieldValue | null | undefined,
  mapped: ReturnType<AssetMap<unknown>>,
) {
  // A blank override is no override, the way the asset's own alt text is stored.
  const override = value?.alt?.trim() ? value.alt : null
  return override ?? mapped.alt ?? raw.altText ?? null
}

function resolveCaption(
  raw: AssetDeliveryRaw,
  value: AssetFieldValue | null | undefined,
  mapped: ReturnType<AssetMap<unknown>>,
) {
  if (value?.caption === false) return null
  const caption = value?.caption ?? mapped.caption ?? raw.caption
  return caption?.trim() || null
}

/** Projects one delivery row onto its placement; a throwing `map` degrades to the unmapped asset. */
export function projectAsset(
  raw: AssetDeliveryRaw,
  value: AssetFieldValue | null | undefined,
  { map, overrides }: AssetProjection,
) {
  const mapped = applyMap(map, toSource(raw, value, overrides))
  const {
    altText: _altText,
    caption: _caption,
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
    caption: resolveCaption(raw, value, mapped),
    priority: value?.kind === 'image' && value.priority === true,
    meta: mapped.meta ?? {},
  }
}

/**
 * The post-resolve projection stored on `descriptor.select`: applies the
 * field's `map` and the value's own per-placement keys. Rows arrive parallel
 * to the stored value, so they pair by index.
 */
export function makeAssetSelect(
  map?: AssetMap<unknown>,
  overrides?: AssetProjection['overrides'],
): ExternalFieldSelect {
  const projection = { map, overrides } as AssetProjection
  return (resolved, input) => {
    if (resolved == null) return resolved
    const values = toAssetMarkers(input as AssetFieldValue[] | null)
    return Array.isArray(resolved)
      ? resolved.map((raw, index) =>
          projectAsset(raw as AssetDeliveryRaw, values[index], projection),
        )
      : projectAsset(resolved as AssetDeliveryRaw, values[0], projection)
  }
}
