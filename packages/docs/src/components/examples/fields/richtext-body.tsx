'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { MockCmsProvider } from '@/components/cms-mock/mock-cms-provider'
import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { body } from './richtext-body-snippet'

export function RichtextBodyExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: body })),
    [],
  )
  return (
    <MockCmsProvider assets>
      <PreviewCard {...form} />
    </MockCmsProvider>
  )
}
