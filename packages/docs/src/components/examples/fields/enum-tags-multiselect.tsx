'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { tagsMultiselect } from './enum-tags-multiselect-snippet'

export function TagsMultiselectExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ tags: tagsMultiselect })),
    [],
  )
  return <PreviewCard {...form} />
}
