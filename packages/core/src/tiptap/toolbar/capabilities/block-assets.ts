import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { RichTextAssetsMeta } from '#schema'

const BLOCK_ASSET_KINDS = [
  'image',
  'video',
] as const satisfies readonly AssetKind[]

type BlockAssetKind = (typeof BLOCK_ASSET_KINDS)[number]

function isBlockAssetKind(kind: AssetKind): kind is BlockAssetKind {
  return BLOCK_ASSET_KINDS.some((block) => block === kind)
}

export function resolveBlockAssetAccept(
  assets: RichTextAssetsMeta | null | undefined,
): BlockAssetKind[] {
  if (!assets) return []
  if (!assets.accept?.length) return [...BLOCK_ASSET_KINDS]
  return assets.accept.filter(isBlockAssetKind)
}

export function hasBlockAssetKinds(
  assets: RichTextAssetsMeta | null | undefined,
) {
  if (!assets) return false
  if (!assets.accept?.length) return true
  return assets.accept.some(isBlockAssetKind)
}
