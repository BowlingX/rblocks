import type { MessageDescriptor } from 'react-intl'

import { type LucideIcon, Monitor, Smartphone, Tablet } from 'lucide-react'

import { messages } from './viewport-presets.lang.js'

export const VIEWPORT_WIDTHS = {
  mobile: 375,
  tablet: 768,
  desktop: 1024,
} as const

export type ViewportPresetId = keyof typeof VIEWPORT_WIDTHS

export interface ViewportPreset {
  id: ViewportPresetId
  width: number
  icon: LucideIcon
  label: MessageDescriptor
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
