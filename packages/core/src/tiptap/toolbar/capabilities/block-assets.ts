import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { RichTextAssetsMeta } from '#schema'

const BLOCK_ASSET_KINDS: readonly AssetKind[] = ['image', 'video']

export function resolveBlockAssetAccept(
  assets: RichTextAssetsMeta | null | undefined,
): AssetKind[] {
  if (!assets) return []
  if (!assets.accept?.length) return [...BLOCK_ASSET_KINDS]
  return assets.accept.filter((kind) => BLOCK_ASSET_KINDS.includes(kind))
}

export function hasBlockAssetKinds(
  assets: RichTextAssetsMeta | null | undefined,
): boolean {
  if (!assets) return false
  if (!assets.accept?.length) return true
  return assets.accept.some((kind) => BLOCK_ASSET_KINDS.includes(kind))
}
