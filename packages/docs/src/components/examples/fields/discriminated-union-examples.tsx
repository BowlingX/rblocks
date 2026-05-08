'use client'

// fallow-ignore-file code-duplication
// docs example mirrors the storybook fixture by design — sharing the schema
// across packages would couple the docs build to core's storybook-only code.

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'
import { z } from 'zod'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

export function MediaUnionExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          media: field.discriminatedUnion(
            'type',
            [
              field.object({
                type: z.literal('image'),
                src: field.string({ label: 'Image URL' }),
                alt: field.string({ label: 'Alt Text' }),
              }),
              field.object({
                type: z.literal('video'),
                src: field.string({ label: 'Video URL' }),
                autoplay: field.boolean({ label: 'Autoplay' }),
              }),
            ],
            {
              label: 'Media',
              discriminatorLabel: 'Media Type',
              optionLabels: { image: 'Image', video: 'Video' },
            },
          ),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}
