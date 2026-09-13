'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { apiToken } from './string-secret-is-set-snippet'

export function SecretIsSetExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: apiToken })),
    [],
  )
  return <PreviewCard {...form} />
}
