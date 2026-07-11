import type { AssetKind } from '#cms/assets'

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

export function collectAssetIds(
  value: AssetFieldValue | AssetFieldValue[] | null | undefined,
): string[] {
  if (!value) return []
  const values = Array.isArray(value) ? value : [value]
  return values.filter((v) => isAssetValue(v)).map((v) => v.id)
}
