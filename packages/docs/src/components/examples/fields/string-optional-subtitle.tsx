'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { subtitle } from './string-optional-subtitle-snippet'

export function OptionalSubtitleExample() {
  const form = useMemo(() => buildPreviewProps(field.object({ subtitle })), [])
  return <PreviewCard {...form} />
}
