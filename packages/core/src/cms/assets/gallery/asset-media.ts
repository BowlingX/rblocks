import type { FileAsset, ImageAsset, VideoAsset } from '#gql/graphql.js'

type SizedAsset =
  | Pick<ImageAsset, '__typename' | 'width' | 'height' | 'thumbhash'>
  | Pick<VideoAsset, '__typename' | 'width' | 'height'>
  | Pick<FileAsset, '__typename'>

export function assetSize(asset: SizedAsset) {
  if (asset.__typename !== 'ImageAsset' && asset.__typename !== 'VideoAsset') {
    return null
  }
  const { width, height } = asset
  return width && height && width > 0 && height > 0 ? { width, height } : null
}

export function assetThumbhash(asset: SizedAsset) {
  return asset.__typename === 'ImageAsset' ? (asset.thumbhash ?? null) : null
}
