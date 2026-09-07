'use client'

import type { ComponentProps } from 'react'
import { useMemo } from 'react'

import type { ComponentRegistry, SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import { Main } from '@rblocks/core/app'
import { WebMcpServer } from '@rblocks/mcp/web'

import type { EditorProps } from '../pages/app-page.js'
import type { DocumentHrefResolver } from '../routing.js'

import { documentHrefResolver } from '../routing.js'

type MainProps = ComponentProps<typeof Main>

export interface ClientOptions<
  TSchemas extends SchemaRegistry = SchemaRegistry,
> {
  componentRegistry: ComponentRegistry<TSchemas>
  documentTypeRegistry?: DocumentTypeRegistry
  assetMetadataSchema?: MainProps['assetMetadataSchema']
  customControls?: MainProps['customControls']
  resolveDocumentHref?: DocumentHrefResolver
  loadMessages?: MainProps['loadMessages']
  webMcp?: boolean
}

export function Editor<TSchemas extends SchemaRegistry>({
  baseURL,
  resolve,
  serviceWorker,
  homeSlug,
  componentRegistry,
  documentTypeRegistry,
  assetMetadataSchema,
  customControls,
  resolveDocumentHref,
  loadMessages,
  webMcp = true,
}: EditorProps & ClientOptions<TSchemas>) {
  const hrefResolver = useMemo(
    () => resolveDocumentHref ?? documentHrefResolver(homeSlug),
    [resolveDocumentHref, homeSlug],
  )
  return (
    <Main
      baseURL={baseURL}
      componentRegistry={componentRegistry}
      documentTypeRegistry={documentTypeRegistry}
      resolve={resolve}
      assetMetadataSchema={assetMetadataSchema}
      customControls={customControls}
      resolveDocumentHref={hrefResolver}
      loadMessages={loadMessages}
      serviceWorker={serviceWorker}
    >
      {webMcp ? <WebMcpServer /> : null}
    </Main>
  )
}
