import type * as z from 'zod'

import { pick } from 'es-toolkit/compat'

import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { WatermarkPlacement } from '#cms/assets/watermark.js'

import { assetVariantKey, imageEditOptions } from '#cms/assets/image-edit.js'
import { watermarkPlacement } from '#cms/assets/imgproxy.js'
import { isReferenceMarker } from '#cms/reference-marker.js'

import type { AssetFieldValue } from './types.js'

import { assetPlacementSchema } from './placement-schema.js'

export function isAssetValue(value: unknown): value is AssetFieldValue {
  return isReferenceMarker(value, '$asset')
}

export function assetMarker(id: string, kind: AssetKind): AssetFieldValue {
  return { $asset: true, id, kind }
}

/** The per-placement image edits, or `undefined` when the kind cannot carry them. */
export function imageOptionsOf(value: AssetFieldValue | null | undefined) {
  return value?.kind === 'image' ? value.image : undefined
}

/** The placement's edit chain: image edits plus its watermark override, empty when it carries neither. */
export function placementEditChain(
  placement:
    | Pick<AssetFieldValue, 'kind' | 'image' | keyof WatermarkPlacement>
    | null
    | undefined,
) {
  if (placement?.kind !== 'image') return ''
  return [imageEditOptions(placement.image), watermarkPlacement(placement)]
    .filter(Boolean)
    .join('/')
}

/** The one key a marker is requested and looked up under, so the two agree. */
export function markerVariantKey(marker: AssetFieldValue) {
  return assetVariantKey(marker.id, placementEditChain(marker))
}

type AuthoredAssetKey = keyof z.output<typeof assetPlacementSchema>

/** Keys an author may write beside the id; the rest is rebuilt from the library row. */
export const AUTHORED_ASSET_KEYS = assetPlacementSchema.keyof().options

/** Of those, the ones a field's `map` reads off the placement. */
export const MAP_PLACEMENT_KEYS = [
  'alt',
  'caption',
  'priority',
  'image',
] as const satisfies readonly AuthoredAssetKey[]

/** Of those, the ones describing the slot rather than the photo. */
export const ASSET_SLOT_KEYS = ['priority'] as const

function pickAuthored(entry: unknown, keys: readonly string[]) {
  return pick(entry as Record<string, unknown>, keys)
}

/** Merges the authored keys of `entry` onto a rebuilt marker. */
export function withAuthoredAssetKeys(marker: AssetFieldValue, entry: unknown) {
  return { ...marker, ...pickAuthored(entry, AUTHORED_ASSET_KEYS) }
}

/** Carries per-placement edits across a re-pick; only slot keys survive a swap. */
export function carryAssetEdits(
  next: AssetFieldValue,
  previous: AssetFieldValue | null | undefined,
) {
  if (!previous) return next
  const carried = pickAuthored(
    previous,
    previous.id === next.id ? AUTHORED_ASSET_KEYS : ASSET_SLOT_KEYS,
  )
  return Object.keys(carried).length === 0 ? next : { ...next, ...carried }
}

/** The stored value as a marker list, whatever shape the field holds it in. */
export function toAssetMarkers(
  value: AssetFieldValue | AssetFieldValue[] | null | undefined,
) {
  if (!value) return []
  return Array.isArray(value) ? value : [value]
}
