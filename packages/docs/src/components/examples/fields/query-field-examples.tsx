'use client'

import { useMemo } from 'react'

import type * as z from 'zod'

import { builtinControls } from '@rblocks/core/fields/controls'
import { field } from '@rblocks/core/schema'
import { CustomControlProvider } from '@rblocks/core/ui/form/json-form'

import { MockCmsProvider } from '@/components/cms-mock/mock-cms-provider'
import { NoopExternalDataProvider } from '@/components/examples/external/external-field-example'
import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { featuredPosts } from './collection-pick-snippet'
import { latestPosts } from './collection-query-snippet'
import { pages } from './document-query-snippet'

function QueryFieldPreview({ props }: { props: z.ZodObject<z.ZodRawShape> }) {
  const form = useMemo(() => buildPreviewProps(props), [props])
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

const collectionQueryProps = field.object({ latestPosts })
const collectionPickProps = field.object({ featuredPosts })
const documentQueryProps = field.object({ pages })

export const CollectionQueryExample = () => (
  <QueryFieldPreview props={collectionQueryProps} />
)

export const CollectionPickExample = () => (
  <QueryFieldPreview props={collectionPickProps} />
)

export const DocumentQueryExample = () => (
  <QueryFieldPreview props={documentQueryProps} />
)
