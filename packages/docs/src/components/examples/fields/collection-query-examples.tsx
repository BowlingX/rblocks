'use client'

import { useMemo } from 'react'

import { builtinControls } from '@rblocks/core/fields/controls'
import { field } from '@rblocks/core/schema'
import { CustomControlProvider } from '@rblocks/core/ui/form/json-form'

import { MockCmsProvider } from '@/components/cms-mock/mock-cms-provider'
import { NoopExternalDataProvider } from '@/components/examples/external/external-field-example'
import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { latestPosts } from './collection-query-snippet'

export function CollectionQueryExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ latestPosts })),
    [],
  )
  return (
    <MockCmsProvider>
      <CustomControlProvider controls={builtinControls}>
        <NoopExternalDataProvider>
          <PreviewCard {...form} />
        </NoopExternalDataProvider>
      </CustomControlProvider>
    </MockCmsProvider>
  )
}
