'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { themeColor } from './color-theme-presets-snippet'

export function ThemeColorPresetsExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ color: themeColor })),
    [],
  )
  return <PreviewCard {...form} />
}
