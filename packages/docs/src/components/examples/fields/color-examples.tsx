'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

export function BackgroundColorExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({ value: field.color({ label: 'Background Color' }) }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}

export function ThemeColorPresetsExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          color: field
            .color({
              label: 'Theme Color',
              presets: [
                { value: '#000000', label: 'Black' },
                { value: '#ffffff', label: 'White' },
              ],
              presetsOnly: true,
            })
            .nullish(),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}
