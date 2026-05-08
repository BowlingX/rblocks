'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

export function ShowCtaExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          value: field.boolean({
            label: 'Show CTA',
            description: 'Some description',
            placeholder: 'Check to enable',
          }),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}
