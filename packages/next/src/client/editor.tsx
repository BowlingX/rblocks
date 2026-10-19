'use client'

import type { ComponentProps } from 'react'

import type { ComponentRegistry, SchemaRegistry } from '@rblocks/core/cms'
import type {
  CollectionRegistry,
  DocumentTypeRegistry,
} from '@rblocks/core/schema'

import { Main, type RegistryInput } from '@rblocks/core/app'
import { WebMcpServer } from '@rblocks/mcp/web'

import type { EditorProps } from '../pages/app-page.js'
import type { DocumentHrefResolver } from '../routing.js'

type MainProps = ComponentProps<typeof Main>

export interface ClientOptions<
  TSchemas extends SchemaRegistry = SchemaRegistry,
> {
  componentRegistry: RegistryInput<ComponentRegistry<TSchemas>>
  documentTypeRegistry?: RegistryInput<DocumentTypeRegistry>
  /** The collection registry given to `defineApp`. */
  collections?: RegistryInput<CollectionRegistry>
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
  previewUrl,
  componentRegistry,
  documentTypeRegistry,
  collections,
  assetMetadataSchema,
  customControls,
  resolveDocumentHref,
  loadMessages,
  webMcp = true,
}: EditorProps & ClientOptions<TSchemas>) {
  return (
    <Main
      baseURL={baseURL}
      componentRegistry={componentRegistry}
      documentTypeRegistry={documentTypeRegistry}
      collections={collections}
      resolve={resolve}
      lookupUrl={lookupUrl}
      assetMetadataSchema={assetMetadataSchema}
      customControls={customControls}
      resolveDocumentHref={resolveDocumentHref}
      loadMessages={loadMessages}
      serviceWorker={serviceWorker}
      previewUrl={previewUrl}
    >
      {webMcp ? <WebMcpServer /> : null}
    </Main>
  )
}
