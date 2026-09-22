import {
  type Anchor,
  type AssetWatermarkConfig,
  assetWatermarkSetting,
  placementWatermark,
  type WatermarkPlacement,
} from '@rblocks/core/cms/assets'

import { config } from '#config.js'

export interface WatermarkColumns {
  watermark: boolean
  watermark_position: Anchor | null
}

export const watermarkConfig: AssetWatermarkConfig = {
  enabled: config.ASSET_WATERMARK_ENABLED,
  position: config.ASSET_WATERMARK_POSITION,
  positions: config.ASSET_WATERMARK_POSITIONS,
}

/** The watermark one rendition carries: the asset's own, unless `placement` switches or moves it. Null when it shows none. */
export function appliedWatermark(
  asset: WatermarkColumns,
  placement?: WatermarkPlacement,
) {
  const setting = assetWatermarkSetting(watermarkConfig, {
    watermark: asset.watermark,
    watermarkPosition: asset.watermark_position,
  })
  return setting && placementWatermark(setting, placement)
}
