'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { opacity } from './number-snippet'

export function OpacityExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: opacity })),
    [],
  )
  return <PreviewCard {...form} />
}
