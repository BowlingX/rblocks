'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

export function LinksArrayExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          links: field
            .array(
              field.object({
                label: field.string({ label: 'Label' }),
                url: field.string({ label: 'URL' }),
              }),
              { label: 'Links' },
            )
            .default([{ label: 'Example', url: 'https://example.com' }]),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}
