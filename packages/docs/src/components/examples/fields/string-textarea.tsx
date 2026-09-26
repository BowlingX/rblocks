'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { publicKeys, summary } from './string-textarea-snippet'

export function TextareaStringExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ summary, publicKeys })),
    [],
  )
  return <PreviewCard {...form} />
}
