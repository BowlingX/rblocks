import type { IntlShape, MessageDescriptor } from 'react-intl'

import { type LucideIcon, Monitor, Smartphone, Tablet } from 'lucide-react'

import {
  deviceNameForWidth,
  VIEWPORT_PRESET_IDS,
  VIEWPORT_WIDTHS,
  viewportForWidth,
  type ViewportPresetId,
} from '#viewport'

import { messages } from './viewport-presets.lang.js'

export interface ViewportPreset {
  id: ViewportPresetId
  width: number
  icon: LucideIcon
  label: MessageDescriptor
}

const PRESET_ICONS: Record<ViewportPresetId, LucideIcon> = {
  desktop: Monitor,
  tablet: Tablet,
  mobile: Smartphone,
}

export const VIEWPORT_PRESETS: readonly ViewportPreset[] =
  VIEWPORT_PRESET_IDS.map((id) => ({
    id,
    width: VIEWPORT_WIDTHS[id],
    icon: PRESET_ICONS[id],
    label: messages[id],
  }))

export const VIEWPORT_PRESET_BY_ID = Object.fromEntries(
  VIEWPORT_PRESETS.map((preset) => [preset.id, preset]),
) as Record<ViewportPresetId, ViewportPreset>

/** The preset a width counts as. */
export function presetForWidth(width: number) {
  return VIEWPORT_PRESET_BY_ID[viewportForWidth(width)]
}

/** What a width goes by: the device that has it, else the preset it counts as. */
export function nameForWidth(intl: IntlShape, width: number) {
  return (
    deviceNameForWidth(width) ?? intl.formatMessage(presetForWidth(width).label)
  )
}
