'use client'

import { useMemo } from 'react'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { address } from './object-snippet'

export function AddressObjectExample() {
  const form = useMemo(() => buildPreviewProps(address), [])
  return <PreviewCard {...form} />
}
