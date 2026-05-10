'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { optionalSize } from './enum-optional-size-snippet'

export function OptionalSizeEnumExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ optionalValue: optionalSize })),
    [],
  )
  return <PreviewCard {...form} />
}
