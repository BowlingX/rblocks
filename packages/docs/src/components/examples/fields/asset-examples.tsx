'use client'

import { useMemo } from 'react'

import { assetControls } from '@rblocks/core/fields/controls/asset-controls'
import { field } from '@rblocks/core/schema'
import { CustomControlProvider } from '@rblocks/core/ui/form/json-form'
import { Toast, Toaster } from '@rblocks/core/ui/toast'

import { NoopExternalDataProvider } from '@/components/examples/external/external-field-example'
import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewForm, PreviewFrame } from '@/components/mdx/preview-card'

import { gallery, heroImage } from './asset-snippet'
import { MockCmsProvider } from './cms-mock/mock-cms-provider'

export function AssetExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ heroImage, gallery })),
    [],
  )
  return (
    <MockCmsProvider>
      <PreviewFrame>
        <Toast.Provider>
          <NoopExternalDataProvider>
            <CustomControlProvider controls={assetControls}>
              <PreviewForm {...form} />
            </CustomControlProvider>
          </NoopExternalDataProvider>
          <Toaster />
        </Toast.Provider>
      </PreviewFrame>
    </MockCmsProvider>
  )
}
