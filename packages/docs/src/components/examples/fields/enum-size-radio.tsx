'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { sizeRadio } from './enum-size-radio-snippet'

export function SizeRadioExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ size: sizeRadio })),
    [],
  )
  return <PreviewCard {...form} />
}
