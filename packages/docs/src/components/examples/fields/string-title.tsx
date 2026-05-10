'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { title } from './string-title-snippet'

export function TitleStringExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: title })),
    [],
  )
  return <PreviewCard {...form} />
}
