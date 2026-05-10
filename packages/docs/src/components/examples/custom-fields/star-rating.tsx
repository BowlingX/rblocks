'use client'

import { useMemo } from 'react'

import { CustomControlProvider } from '@rblocks/core/ui/form/json-form'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { ratingSchema } from './star-rating-binding-snippet'
import { customControls } from './star-rating-control-snippet'

export function StarRatingExample() {
  const form = useMemo(() => buildPreviewProps(ratingSchema), [])
  return (
    <CustomControlProvider controls={customControls}>
      <PreviewCard {...form} />
    </CustomControlProvider>
  )
}
