'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { showCta } from './boolean-snippet'

export function ShowCtaExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: showCta })),
    [],
  )
  return <PreviewCard {...form} />
}
