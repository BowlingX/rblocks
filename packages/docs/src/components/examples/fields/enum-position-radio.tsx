'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { positionRadio } from './enum-position-radio-snippet'

export function PositionRadioWithIconsExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ position: positionRadio })),
    [],
  )
  return <PreviewCard {...form} />
}
