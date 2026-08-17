'use client'

import { useMemo } from 'react'

import { builtinControls } from '@rblocks/core/fields/controls'
import { field } from '@rblocks/core/schema'
import { CustomControlProvider } from '@rblocks/core/ui/form/json-form'

import { MockCmsProvider } from '@/components/cms-mock/mock-cms-provider'
import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { buttonLink, relatedPages } from './link-snippet'

export function LinkExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ buttonLink, relatedPages })),
    [],
  )
  return (
    <MockCmsProvider>
      <CustomControlProvider controls={builtinControls}>
        <PreviewCard {...form} />
      </CustomControlProvider>
    </MockCmsProvider>
  )
}
