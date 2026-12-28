import type { ViewportPresetId } from './viewport-sizes.js'

export interface DevicePreset {
  name: string
  /** In CSS pixels, held the way its group says. */
  width: number
}

export interface DevicePresetGroup {
  viewport: ViewportPresetId
  orientation?: 'portrait' | 'landscape'
  devices: readonly DevicePreset[]
}

/** The devices people size a frame to, narrowest first; no two share a width, so a width marks one of them. */
export const DEVICE_PRESETS: readonly DevicePresetGroup[] = [
  {
    viewport: 'mobile',
    devices: [
      { name: 'Galaxy S26', width: 360 },
      { name: 'iPhone SE', width: 375 },
      { name: 'iPhone 17e', width: 390 },
      { name: 'iPhone Pro', width: 402 },
      { name: 'Pixel 10', width: 412 },
      { name: 'iPhone Pro Max', width: 440 },
    ],
  },
  {
    viewport: 'tablet',
    orientation: 'portrait',
    devices: [
      { name: 'iPad 9.7″', width: 768 },
      { name: 'iPad Air 11″', width: 820 },
      { name: 'iPad Pro 11″', width: 834 },
      { name: 'iPad Pro 13″', width: 1032 },
    ],
  },
  {
    viewport: 'tablet',
    orientation: 'landscape',
    devices: [
      { name: 'iPad 9.7″', width: 1024 },
      { name: 'iPad Air 11″', width: 1180 },
      { name: 'iPad Pro 11″', width: 1210 },
      { name: 'iPad Pro 13″', width: 1376 },
    ],
  },
  {
    viewport: 'desktop',
    devices: [
      { name: 'Laptop', width: 1280 },
      { name: 'Laptop L', width: 1440 },
      { name: 'MacBook Pro 14″', width: 1512 },
      { name: 'MacBook Pro 16″', width: 1728 },
      { name: 'Full HD', width: 1920 },
      { name: 'QHD', width: 2560 },
    ],
  },
]

export const DEVICE_WIDTHS: readonly number[] = DEVICE_PRESETS.flatMap(
  ({ devices }) => devices.map(({ width }) => width),
)
