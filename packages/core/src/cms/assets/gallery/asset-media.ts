import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

export function assetSize(asset: AssetGalleryAssetFragment) {
  if (asset.__typename !== 'ImageAsset' && asset.__typename !== 'VideoAsset') {
    return null
  }
  const { width, height } = asset
  return width && height && width > 0 && height > 0 ? { width, height } : null
}

export function assetThumbhash(asset: AssetGalleryAssetFragment) {
  return asset.__typename === 'ImageAsset' ? (asset.thumbhash ?? null) : null
}
