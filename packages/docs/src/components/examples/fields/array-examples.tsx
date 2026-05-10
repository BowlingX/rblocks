'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { links } from './array-snippet'

export function LinksArrayExample() {
  const form = useMemo(() => buildPreviewProps(field.object({ links })), [])
  return <PreviewCard {...form} />
}
