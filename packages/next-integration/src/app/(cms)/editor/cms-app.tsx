'use client'

import type { ResolveAction } from '@rblocks/core/cms'

import { Main } from '@rblocks/core/app'
import { WebMcpServer } from '@rblocks/mcp/web'

import { assetMetadataSchema } from '@/lib/cms/asset-metadata'
import { documentTypeRegistry } from '@/lib/cms/document-types'
import { componentRegistry } from '@/lib/cms/registry'
import { linkHref } from '@/lib/cms/routing'
import { EDITOR_PATH } from '@/lib/paths'
import { SW_URL } from '@/lib/pwa'

interface Props {
  resolve: ResolveAction
  baseURL: string
}

const serviceWorker = {
  url: SW_URL,
  scope: EDITOR_PATH,
  enabled:
    process.env.NODE_ENV === 'production' ||
    process.env.NEXT_PUBLIC_ENABLE_SW === '1',
}

export function CmsApp({ resolve, baseURL }: Props) {
  return (
    <Main
      baseURL={baseURL}
      componentRegistry={componentRegistry}
      documentTypeRegistry={documentTypeRegistry}
      resolve={resolve}
      assetMetadataSchema={assetMetadataSchema}
      resolveDocumentHref={linkHref}
      serviceWorker={serviceWorker}
    >
      <WebMcpServer />
    </Main>
  )
}
