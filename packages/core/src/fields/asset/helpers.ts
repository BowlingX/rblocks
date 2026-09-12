import { pick } from 'es-toolkit/compat'

import type { AssetKind } from '#cms/assets/delivery-config.js'

import { assetVariantKey, imageEditOptions } from '#cms/assets/image-edit.js'

import type { AssetFieldValue } from './types.js'

export function isAssetValue(value: unknown): value is AssetFieldValue {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return candidate['$asset'] === true && typeof candidate['id'] === 'string'
}

export function assetMarker(
  id: string,
  kind: AssetKind,
  snapshot?: Pick<AssetFieldValue, 'width' | 'height' | 'thumbhash'>,
): AssetFieldValue {
  return {
    $asset: true,
    id,
    kind,
    width: snapshot?.width ?? null,
    height: snapshot?.height ?? null,
    thumbhash: snapshot?.thumbhash ?? null,
  }
}

/** The per-placement image edits, or `undefined` when the kind cannot carry them. */
export function imageOptionsOf(value: AssetFieldValue | null | undefined) {
  return value?.kind === 'image' ? value.image : undefined
}

/** The marker's edit chain, empty when it carries no edits. */
export function markerEditChain(value: AssetFieldValue | null | undefined) {
  return imageEditOptions(imageOptionsOf(value))
}

/** The one key a marker is requested and looked up under, so the two agree. */
export function markerVariantKey(marker: AssetFieldValue) {
  return assetVariantKey(marker.id, markerEditChain(marker))
}

/** Keys an author may write beside the id; the rest is rebuilt from the library row. */
export const AUTHORED_ASSET_KEYS = ['alt', 'priority', 'image'] as const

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

export function collectAssetIds(
  value: AssetFieldValue | AssetFieldValue[] | null | undefined,
) {
  return toAssetMarkers(value)
    .filter((v) => isAssetValue(v))
    .map((v) => v.id)
}
