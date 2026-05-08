'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

export function RichtextBodyExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          value: field.richtext({
            label: 'Body',
            toolbar: ['bold', 'italic'],
          }),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}
