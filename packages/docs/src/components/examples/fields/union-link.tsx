'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { link } from './union-link-snippet'

export function LinkUnionExample() {
  const form = useMemo(() => buildPreviewProps(field.object({ link })), [])
  return <PreviewCard {...form} />
}
