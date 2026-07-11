import { imgproxyTransform } from '@rblocks/core/cms/assets'
import { context, lambda, list, type Step } from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

import { config } from '#config.js'
import { isReadyImage, toDownloadUrl } from '#lib/assets/delivery.js'
import { buildImgproxyUrl, isImgproxyConfigured } from '#lib/assets/imgproxy.js'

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
  const options = imgproxyTransform().resize({
    type: 'fit',
    width: size,
    height: size,
  }).modifiers
  return ([key, state, category]: DeliverySpec) =>
    isImgproxyConfigured() && isReadyImage(state, category)
      ? buildImgproxyUrl(key, options)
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
    return lambda(downloadSpec($asset), ([origin, id, state]: DownloadSpec) =>
      toDownloadUrl(origin, id, state),
    )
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
