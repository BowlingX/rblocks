import type { Anchor } from './anchor.js'

/** Where the server places watermarks: the default position and the positions an asset or a placement may pick. */
export interface AssetWatermarkOptions {
  position: Anchor
  positions: readonly Anchor[]
}

/** The server's watermark setup; while `enabled` is false no rendition carries a watermark. */
export interface AssetWatermarkConfig extends AssetWatermarkOptions {
  enabled: boolean
}

/** The watermark of one rendition, with `position` already resolved. */
export interface AssetWatermark {
  position: Anchor
}

/** The watermark columns of one asset. */
export interface AssetWatermarkColumns {
  watermark: boolean
  watermarkPosition?: Anchor | null
}

/** An asset's own watermark: whether it shows by default, and where it sits when it does. */
export interface AssetWatermarkSetting extends AssetWatermarkOptions {
  show: boolean
}

/** What one placement overrides; `null` or absent follows the asset. */
export interface WatermarkPlacement {
  watermark?: boolean | null
  watermarkPosition?: Anchor | null
}

/** The first candidate among the allowed positions, else the default position. */
function resolveWatermarkPosition(
  options: AssetWatermarkOptions,
  candidates: readonly unknown[],
) {
  const allowed = new Set<unknown>(options.positions)
  const requested = candidates.find((candidate) => allowed.has(candidate))
  return (requested as Anchor | undefined) ?? options.position
}

/** The asset's own watermark under `config`; `null` while either is unknown or watermarks are switched off. */
export function assetWatermarkSetting(
  config: AssetWatermarkConfig | null | undefined,
  asset: AssetWatermarkColumns | null | undefined,
) {
  if (!config?.enabled || !asset) return null
  return {
    show: asset.watermark,
    position: resolveWatermarkPosition(config, [asset.watermarkPosition]),
    positions: config.positions,
  }
}

/** The watermark a placement of the asset renders with; `null` when it shows none. */
export function placementWatermark(
  asset: AssetWatermarkSetting | null,
  placement?: WatermarkPlacement | null,
) {
  if (!asset || !(placement?.watermark ?? asset.show)) return null
  return {
    position: resolveWatermarkPosition(asset, [placement?.watermarkPosition]),
  }
}
