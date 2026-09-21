import { describe, expect, it } from 'vitest'

import { assetWatermarkSetting, placementWatermark } from './watermark.js'

const CONFIG = {
  enabled: true,
  position: 'ne',
  positions: ['ne', 'se'],
} as const

const asset = (watermark: boolean, watermarkPosition: 'se' | 'w' | null) =>
  assetWatermarkSetting(CONFIG, { watermark, watermarkPosition })

describe('placementWatermark', () => {
  it('shows none while watermarks are switched off', () => {
    const off = assetWatermarkSetting(
      { ...CONFIG, enabled: false },
      { watermark: true },
    )
    expect(placementWatermark(off, { watermark: true })).toBeNull()
  })

  it('follows the asset while the placement overrides nothing', () => {
    expect(placementWatermark(asset(false, 'se'))).toBeNull()
    expect(placementWatermark(asset(true, 'se'), { watermark: null })).toEqual({
      position: 'se',
    })
  })

  it('lets the placement switch the watermark either way', () => {
    expect(
      placementWatermark(asset(true, 'se'), { watermark: false }),
    ).toBeNull()
    expect(placementWatermark(asset(false, null), { watermark: true })).toEqual(
      {
        position: 'ne',
      },
    )
  })

  it('bounds every position by the allowed ones', () => {
    expect(
      placementWatermark(asset(true, 'w'), { watermarkPosition: 'se' })
        ?.position,
    ).toBe('se')
    expect(
      placementWatermark(asset(true, 'se'), { watermarkPosition: 'w' })
        ?.position,
    ).toBe('se')
    expect(placementWatermark(asset(true, 'w'))?.position).toBe('ne')
  })
})
