'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { body } from './richtext-body-snippet'

export function RichtextBodyExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: body })),
    [],
  )
  return <PreviewCard {...form} />
}
