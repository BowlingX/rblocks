'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { columns, overlay, optional } from './number-slider-snippet'
import { opacity } from './number-snippet'
import { width } from './number-unit-snippet'

export function OpacityExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: opacity })),
    [],
  )
  return <PreviewCard {...form} />
}

export function WidthUnitExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: width })),
    [],
  )
  return <PreviewCard {...form} />
}

export function SliderExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ overlay, columns, optional })),
    [],
  )
  return <PreviewCard {...form} />
}
