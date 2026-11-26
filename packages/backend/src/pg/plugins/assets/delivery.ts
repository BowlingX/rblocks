import { type Anchor, imgproxyTransform } from '@rblocks/core/cms/assets'
import {
  access,
  constant,
  context,
  lambda,
  list,
  type Step,
} from 'postgraphile/grafast'
import { extendSchema } from 'postgraphile/utils'

import { config } from '#config.js'
import {
  isReadyImage,
  toDownloadUrl,
  toVersionDownloadUrl,
} from '#lib/assets/delivery.js'
import { isImgproxyConfigured, renditionSigner } from '#lib/assets/imgproxy.js'
import { watermarkConfig } from '#lib/assets/watermark.js'

import { deliveryTypeDefs } from './delivery.typedefs.js'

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
  etag: string | null,
]
type VersionDownloadSpec = readonly [
  origin: string | null | undefined,
  assetId: string,
  id: string,
]

interface AssetStep extends Step {
  get(
    column:
      | 'id'
      | 'storage_key'
      | 'state'
      | 'category'
      | 'etag'
      | 'watermark'
      | 'watermark_position',
  ): Step
}

interface VersionStep extends Step {
  get(column: 'id' | 'asset_id' | 'storage_key'): Step
}

function deliverySpec($asset: AssetStep, $storageKey: Step) {
  return list([
    $storageKey,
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
    $asset.get('etag'),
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
      deliverySpec($asset, $asset.get('storage_key')),
      toImgproxyUrl(config.ASSET_THUMBNAIL_SIZE),
    )
  },
  previewUrl($asset: AssetStep) {
    return lambda(
      deliverySpec($asset, $asset.get('storage_key')),
      toImgproxyUrl(config.ASSET_PREVIEW_SIZE),
    )
  },
  downloadUrl($asset: AssetStep) {
    return lambda(downloadSpec($asset), (spec: DownloadSpec) =>
      toDownloadUrl(...spec),
    )
  },
}

function versionPlans(assetOf: ($version: VersionStep) => AssetStep) {
  return {
    thumbnailUrl($version: VersionStep) {
      return lambda(
        deliverySpec(assetOf($version), $version.get('storage_key')),
        toImgproxyUrl(config.ASSET_THUMBNAIL_SIZE),
      )
    },
    downloadUrl($version: VersionStep) {
      const $spec = list([
        context().get('requestOrigin'),
        $version.get('asset_id'),
        $version.get('id'),
      ]) as Step<VersionDownloadSpec>
      return lambda($spec, (spec: VersionDownloadSpec) =>
        toVersionDownloadUrl(...spec),
      )
    },
  }
}

const watermarkConfigPlans = {
  enabled: ($config: Step) => access($config, 'enabled'),
  position: ($config: Step) => access($config, 'position'),
  positions: ($config: Step) => access($config, 'positions'),
}

export const AssetDeliveryPlugin = extendSchema((build) => {
  const assetResource = build.input.pgRegistry.pgResources['asset']
  if (!assetResource) throw new Error('pgResource missing for asset')

  return {
    typeDefs: deliveryTypeDefs,
    objects: {
      Query: {
        plans: { assetWatermarkConfig: () => constant(watermarkConfig) },
      },
      AssetWatermarkConfig: { plans: watermarkConfigPlans },
      ImageAsset: { plans },
      VideoAsset: { plans },
      FileAsset: { plans },
      AssetVersion: {
        plans: versionPlans(
          ($version) =>
            assetResource.get({
              id: $version.get('asset_id'),
            }) as unknown as AssetStep,
        ),
      },
    },
  }
}, 'AssetDeliveryPlugin')
