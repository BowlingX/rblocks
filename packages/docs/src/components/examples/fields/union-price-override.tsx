'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { price } from './union-price-override-snippet'

export function PriceOverrideExample() {
  const form = useMemo(() => buildPreviewProps(field.object({ price })), [])
  return <PreviewCard {...form} />
}
