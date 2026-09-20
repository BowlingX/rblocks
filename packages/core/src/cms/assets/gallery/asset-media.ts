import { File, Film, Image } from 'lucide-react'

import type {
  AssetGalleryAssetFragment,
  FileAsset,
  ImageAsset,
  VideoAsset,
} from '#gql/graphql.js'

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

export function assetCategoryIcon(
  category: AssetGalleryAssetFragment['category'] | null | undefined,
) {
  if (category === 'image') return Image
  if (category === 'video') return Film
  return File
}
