import {
  VIEWPORT_PRESET_IDS,
  VIEWPORT_WIDTHS,
  type ViewportPresetId,
} from './viewport-sizes.js'

export interface DevicePreset {
  /** Without one, its viewport's. */
  name?: string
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
      { width: VIEWPORT_WIDTHS.mobile },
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
      { name: 'iPad mini', width: 744 },
      { width: VIEWPORT_WIDTHS.tablet },
      { name: 'iPad Air 11″', width: 820 },
      { name: 'iPad Pro 11″', width: 834 },
      { name: 'iPad Pro 13″', width: 1032 },
    ],
  },
  {
    viewport: 'tablet',
    orientation: 'landscape',
    devices: [
      { name: 'iPad mini', width: 1133 },
      { name: 'iPad Air 11″', width: 1180 },
      { name: 'iPad Pro 11″', width: 1210 },
      { name: 'iPad Pro 13″', width: 1376 },
    ],
  },
  {
    viewport: 'desktop',
    devices: [
      { width: VIEWPORT_WIDTHS.desktop },
      { name: 'Laptop', width: 1280 },
      { name: 'Laptop L', width: 1440 },
      { name: 'MacBook Pro 14″', width: 1512 },
      { name: 'MacBook Pro 16″', width: 1728 },
      { name: 'Full HD', width: 1920 },
      { name: 'QHD', width: 2560 },
    ],
  },
]

const deviceByWidth = new Map(
  DEVICE_PRESETS.flatMap(({ viewport, devices }) =>
    devices.map(({ name, width }) => [width, { viewport, name }] as const),
  ),
)

export const DEVICE_WIDTHS: readonly number[] = [...deviceByWidth.keys()]

/** The name of the device a width belongs to, if one has it. */
export function deviceNameForWidth(width: number) {
  return deviceByWidth.get(width)?.name
}

/** The viewport a width counts as: its device's, else the widest one that fits in it, else the narrowest. */
export function viewportForWidth(width: number): ViewportPresetId {
  return (
    deviceByWidth.get(width)?.viewport ??
    VIEWPORT_PRESET_IDS.find((id) => width >= VIEWPORT_WIDTHS[id]) ??
    'mobile'
  )
}
