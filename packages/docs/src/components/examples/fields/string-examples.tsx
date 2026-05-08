'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

export function TitleStringExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          value: field.string({
            label: 'Title',
            placeholder: 'Enter a title...',
          }),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}

export function OptionalSubtitleExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          subtitle: field
            .string({
              label: 'Subtitle',
              placeholder: 'Enter a subtitle...',
            })
            .default('This field can be cleared')
            .optional(),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}

export function DefaultValueStringExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          someField: field.string({ label: 'A field' }).default(''),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}
