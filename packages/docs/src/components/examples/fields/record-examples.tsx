'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { utm } from './record-snippet'

export function RecordExample() {
  const form = useMemo(() => buildPreviewProps(field.object({ utm })), [])
  return <PreviewCard {...form} />
}
