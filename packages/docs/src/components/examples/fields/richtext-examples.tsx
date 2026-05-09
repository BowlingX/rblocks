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
          }),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}

export function RichtextSingleLineExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          value: field
            .richtext({
              label: 'Headline',
              singleBlock: {
                tag: 'heading',
              },
              features: ['tags', 'separator', 'bold', 'highlight'],
            })
            .default({
              type: 'doc',
              content: [
                {
                  type: 'heading',
                  attrs: { level: 1 },
                  content: [{ type: 'text', text: 'Only headlines allowed.' }],
                },
              ],
            }),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}
