import type { MessageDescriptor } from 'react-intl'

import { type LucideIcon, Monitor, Smartphone, Tablet } from 'lucide-react'

import { messages } from './viewport-presets.lang.js'

export const VIEWPORT_WIDTHS = {
  mobile: 375,
  tablet: 768,
  desktop: 1024,
} as const

export type ViewportPresetId = keyof typeof VIEWPORT_WIDTHS

/** The height of the viewport each preset stands for, which canvas frames give `--rblocks-viewport-height`. */
export const VIEWPORT_HEIGHTS = {
  mobile: 812,
  tablet: 1024,
  desktop: 768,
} as const satisfies Record<ViewportPresetId, number>

export interface ViewportPreset {
  id: ViewportPresetId
  width: number
  icon: LucideIcon
  label: MessageDescriptor
}

export function presetForWidth(width: number): ViewportPreset | undefined {
  return VIEWPORT_PRESETS.find((preset) => preset.width === width)
}

export const VIEWPORT_PRESETS: readonly ViewportPreset[] = [
  {
    id: 'desktop',
    width: VIEWPORT_WIDTHS.desktop,
    icon: Monitor,
    label: messages.desktop,
  },
  {
    id: 'tablet',
    width: VIEWPORT_WIDTHS.tablet,
    icon: Tablet,
    label: messages.tablet,
  },
  {
    id: 'mobile',
    width: VIEWPORT_WIDTHS.mobile,
    icon: Smartphone,
    label: messages.mobile,
  },
]

export const VIEWPORT_PRESET_BY_ID = Object.fromEntries(
  VIEWPORT_PRESETS.map((preset) => [preset.id, preset]),
) as Record<ViewportPresetId, ViewportPreset>
