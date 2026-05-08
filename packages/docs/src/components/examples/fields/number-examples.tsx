'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

export function OpacityExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          value: field
            .number({ label: 'Opacity', placeholder: 'Enter a number' })
            .min(0)
            .max(1)
            .multipleOf(0.1),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}
