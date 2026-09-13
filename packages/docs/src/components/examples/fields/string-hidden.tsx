'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { displayName, rowId } from './string-hidden-snippet'

export function HiddenStringExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ displayName, rowId })),
    [],
  )
  return <PreviewCard {...form} />
}
