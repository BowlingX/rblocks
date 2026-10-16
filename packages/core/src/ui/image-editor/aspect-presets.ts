import type { PixelSize } from './image-transform.js'

export type AspectPresetId =
  | 'free'
  | 'original'
  | '1:1'
  | '4:3'
  | '3:2'
  | '16:9'
  | '9:16'
  | '4:5'

const RATIOS: Record<AspectPresetId, number | null> = {
  free: null,
  original: null,
  '1:1': 1,
  '4:3': 4 / 3,
  '3:2': 3 / 2,
  '16:9': 16 / 9,
  '9:16': 9 / 16,
  '4:5': 4 / 5,
}

export const ASPECT_PRESET_IDS = Object.keys(
  RATIOS,
) as readonly AspectPresetId[]

export function ratioForPreset(preset: AspectPresetId, display: PixelSize) {
  if (preset === 'original') return display.width / display.height
  return RATIOS[preset]
}

const TRANSPOSED: Record<AspectPresetId, AspectPresetId> = {
  free: 'free',
  original: 'original',
  '1:1': '1:1',
  '16:9': '9:16',
  '9:16': '16:9',
  '4:3': 'free',
  '3:2': 'free',
  '4:5': 'free',
}

export function fallbackPreset(available: readonly AspectPresetId[]) {
  return available.includes('free') ? 'free' : (available[0] ?? 'free')
}

/**
 * The preset that matches after a quarter turn. Falls back to `free` rather
 * than re-fitting the crop, which would shrink it on every rotation.
 */
export function transposePreset(
  preset: AspectPresetId,
  available: readonly AspectPresetId[],
) {
  const next = TRANSPOSED[preset]
  return available.includes(next) ? next : fallbackPreset(available)
}
