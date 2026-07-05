import { context, lambda, list, type Step } from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

import { config } from '#config.js'
import { buildImgproxyUrl, isImgproxyConfigured } from '#lib/assets/imgproxy.js'
import { isStorageConfigured } from '#lib/storage/index.js'

const DOWNLOADABLE_STATES = new Set(['uploaded', 'processing', 'ready'])

type DeliverySpec = readonly [key: string, state: string, category: string]
type DownloadSpec = readonly [
  origin: string | null | undefined,
  id: string,
  state: string,
]

interface AssetStep extends Step {
  get(column: 'id' | 'storage_key' | 'state' | 'category'): Step
}

function deliverySpec($asset: AssetStep) {
  return list([
    $asset.get('storage_key'),
    $asset.get('state'),
    $asset.get('category'),
  ]) as Step<DeliverySpec>
}

function downloadSpec($asset: AssetStep) {
  return list([
    context().get('requestOrigin'),
    $asset.get('id'),
    $asset.get('state'),
  ]) as Step<DownloadSpec>
}

function toImgproxyUrl(size: number) {
  return ([key, state, category]: DeliverySpec) =>
    isImgproxyConfigured() && state === 'ready' && category === 'image'
      ? buildImgproxyUrl(key, { width: size, height: size })
      : null
}

function toDownloadUrl([origin, id, state]: DownloadSpec) {
  return origin && isStorageConfigured() && DOWNLOADABLE_STATES.has(state)
    ? `${origin}/api/assets/${id}/download`
    : null
}

const plans = {
  thumbnailUrl($asset: AssetStep) {
    return lambda(
      deliverySpec($asset),
      toImgproxyUrl(config.ASSET_THUMBNAIL_SIZE),
    )
  },
  previewUrl($asset: AssetStep) {
    return lambda(
      deliverySpec($asset),
      toImgproxyUrl(config.ASSET_PREVIEW_SIZE),
    )
  },
  downloadUrl($asset: AssetStep) {
    return lambda(downloadSpec($asset), toDownloadUrl)
  },
}

export const AssetDeliveryPlugin = extendSchema(
  () => ({
    typeDefs: gql`
      extend interface Asset {
        """
        Signed rendition URL sized for gallery tiles (WebP). Null unless the asset is a ready image and image delivery is configured.
        """
        thumbnailUrl: String

        """
        Signed rendition URL sized for detail previews (WebP). Null unless the asset is a ready image and image delivery is configured.
        """
        previewUrl: String

        """
        Stable public URL of the original file, streamed through the backend. Null until the upload is verified or when storage is not configured.
        """
        downloadUrl: String
      }

      extend type ImageAsset {
        thumbnailUrl: String
        previewUrl: String
        downloadUrl: String
      }

      extend type VideoAsset {
        thumbnailUrl: String
        previewUrl: String
        downloadUrl: String
      }

      extend type FileAsset {
        thumbnailUrl: String
        previewUrl: String
        downloadUrl: String
      }
    `,
    objects: {
      ImageAsset: { plans },
      VideoAsset: { plans },
      FileAsset: { plans },
    },
  }),
  'AssetDeliveryPlugin',
)
