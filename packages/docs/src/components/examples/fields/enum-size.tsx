'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { size } from './enum-size-snippet'

export function SizeEnumExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: size })),
    [],
  )
  return <PreviewCard {...form} />
}
