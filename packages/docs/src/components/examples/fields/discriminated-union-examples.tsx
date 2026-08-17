'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { cta } from './discriminated-union-radio-snippet'
import { media } from './discriminated-union-snippet'

export function MediaUnionExample() {
  const form = useMemo(() => buildPreviewProps(field.object({ media })), [])
  return <PreviewCard {...form} />
}

export function RadioUnionExample() {
  const form = useMemo(() => buildPreviewProps(field.object({ cta })), [])
  return <PreviewCard {...form} />
}
