'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { headline } from './richtext-headline-snippet'

export function RichtextSingleLineExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: headline })),
    [],
  )
  return <PreviewCard {...form} />
}
