'use client'

import type { ResolveAction } from '@rblocks/core/cms'

import { Main } from '@rblocks/core/app'

import { assetMetadataSchema } from '@/lib/cms/asset-metadata'
import { documentTypeRegistry } from '@/lib/cms/document-types'
import { componentRegistry } from '@/lib/cms/registry'

interface Props {
  resolve: ResolveAction
  baseURL: string
}

export function CmsApp({ resolve, baseURL }: Props) {
  return (
    <Main
      baseURL={baseURL}
      componentRegistry={componentRegistry}
      documentTypeRegistry={documentTypeRegistry}
      resolve={resolve}
      assetMetadataSchema={assetMetadataSchema}
    />
  )
}
