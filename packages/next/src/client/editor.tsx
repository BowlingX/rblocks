'use client'

import { type ComponentProps, useMemo } from 'react'

import type { ComponentRegistry, SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import { Main } from '@rblocks/core/app'
import { createFetchLookupTransport } from '@rblocks/core/cms/lookups'
import { WebMcpServer } from '@rblocks/mcp/web'

import type { EditorProps } from '../pages/app-page.js'
import type { DocumentHrefResolver } from '../routing.js'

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
  lookupUrl,
  serviceWorker,
  componentRegistry,
  documentTypeRegistry,
  assetMetadataSchema,
  customControls,
  resolveDocumentHref,
  loadMessages,
  webMcp = true,
}: EditorProps & ClientOptions<TSchemas>) {
  const lookup = useMemo(
    () => createFetchLookupTransport(lookupUrl),
    [lookupUrl],
  )
  return (
    <Main
      baseURL={baseURL}
      componentRegistry={componentRegistry}
      documentTypeRegistry={documentTypeRegistry}
      resolve={resolve}
      lookup={lookup}
      assetMetadataSchema={assetMetadataSchema}
      customControls={customControls}
      resolveDocumentHref={resolveDocumentHref}
      loadMessages={loadMessages}
      serviceWorker={serviceWorker}
    >
      {webMcp ? <WebMcpServer /> : null}
    </Main>
  )
}
