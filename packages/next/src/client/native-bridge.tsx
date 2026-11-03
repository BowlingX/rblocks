'use client'

import type { SchemaRegistry } from '@rblocks/core/cms'

import { NativeBridge as NativeBridgePage } from '@rblocks/native-bridge/session'

import type { NativeBridgeProps } from '../pages/app-page.js'
import type { ClientOptions } from './editor.js'

export function NativeBridge<TSchemas extends SchemaRegistry>({
  baseURL,
  resolve,
  lookupUrl,
  componentRegistry,
  documentTypeRegistry,
  collections,
  assetMetadataSchema,
  customControls,
  resolveDocumentHref,
  loadMessages,
}: NativeBridgeProps & ClientOptions<TSchemas>) {
  return (
    <NativeBridgePage
      baseURL={baseURL}
      resolve={resolve}
      lookupUrl={lookupUrl}
      componentRegistry={componentRegistry}
      documentTypeRegistry={documentTypeRegistry}
      collections={collections}
      assetMetadataSchema={assetMetadataSchema}
      customControls={customControls}
      resolveDocumentHref={resolveDocumentHref}
      loadMessages={loadMessages}
    />
  )
}
