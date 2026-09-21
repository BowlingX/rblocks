import { type Anchor, imgproxyTransform } from '@rblocks/core/cms/assets'
import {
  access,
  constant,
  context,
  lambda,
  list,
  type Step,
} from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

import { config } from '#config.js'
import { isReadyImage, toDownloadUrl } from '#lib/assets/delivery.js'
import { isImgproxyConfigured, renditionSigner } from '#lib/assets/imgproxy.js'
import { watermarkConfig } from '#lib/assets/watermark.js'

type DeliverySpec = readonly [
  key: string,
  state: string,
  category: string,
  watermark: boolean,
  watermarkPosition: Anchor | null,
]
type DownloadSpec = readonly [
  origin: string | null | undefined,
  id: string,
  state: string,
]

interface AssetStep extends Step {
  get(
    column:
      | 'id'
      | 'storage_key'
      | 'state'
      | 'category'
      | 'watermark'
      | 'watermark_position',
  ): Step
}

function deliverySpec($asset: AssetStep) {
  return list([
    $asset.get('storage_key'),
    $asset.get('state'),
    $asset.get('category'),
    $asset.get('watermark'),
    $asset.get('watermark_position'),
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
  return ([key, state, category, watermark, position]: DeliverySpec) =>
    isImgproxyConfigured() && isReadyImage(state, category)
      ? renditionSigner(
          { storage_key: key, watermark, watermark_position: position },
          'delivery',
        )(options)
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

const watermarkConfigPlans = {
  enabled: ($config: Step) => access($config, 'enabled'),
  position: ($config: Step) => access($config, 'position'),
  positions: ($config: Step) => access($config, 'positions'),
}

export const AssetDeliveryPlugin = extendSchema(
  () => ({
    typeDefs: gql`
      """
      How the server watermarks images, the same for every asset.
      """
      type AssetWatermarkConfig {
        """
        Whether watermarks are switched on. While false no rendition carries one, whatever an asset or a placement stores.
        """
        enabled: Boolean!
        """
        Position used unless the asset or a placement picks one of \`positions\`.
        """
        position: AssetAnchor!
        """
        Positions an asset or a placement may move the watermark to. Any other position falls back to \`position\`.
        """
        positions: [AssetAnchor!]!
      }

      extend type Query {
        """
        Whether the server watermarks images, and the positions a watermark may take.
        """
        assetWatermarkConfig: AssetWatermarkConfig!
      }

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
      Query: {
        plans: { assetWatermarkConfig: () => constant(watermarkConfig) },
      },
      AssetWatermarkConfig: { plans: watermarkConfigPlans },
      ImageAsset: { plans },
      VideoAsset: { plans },
      FileAsset: { plans },
    },
  }),
  'AssetDeliveryPlugin',
)
