'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { endpoint } from './string-copy-snippet'

export function CopyStringExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: endpoint })),
    [],
  )
  return <PreviewCard {...form} />
}
