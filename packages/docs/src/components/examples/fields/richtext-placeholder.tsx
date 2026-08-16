'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { summary } from './richtext-placeholder-snippet'

export function RichtextPlaceholderExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: summary })),
    [],
  )
  return <PreviewCard {...form} />
}
