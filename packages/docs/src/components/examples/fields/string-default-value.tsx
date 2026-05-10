'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { someField } from './string-default-value-snippet'

export function DefaultValueStringExample() {
  const form = useMemo(() => buildPreviewProps(field.object({ someField })), [])
  return <PreviewCard {...form} />
}
