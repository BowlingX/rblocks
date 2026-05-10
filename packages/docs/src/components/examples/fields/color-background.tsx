'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { backgroundColor } from './color-background-snippet'

export function BackgroundColorExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: backgroundColor })),
    [],
  )
  return <PreviewCard {...form} />
}
