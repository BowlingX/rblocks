'use client'

import { createClient } from '@rblocks/next/client'

import { assetMetadataSchema } from '@/lib/cms/asset-metadata'
import { createCollections } from '@/lib/cms/collections'
import { documentTypeRegistry } from '@/lib/cms/document-types'
import { componentRegistry } from '@/lib/cms/registry'
import { loadMessages } from '@/lib/i18n'

export const { Editor, McpApp, NativeBridge } = createClient({
  componentRegistry,
  documentTypeRegistry,
  collections: createCollections,
  assetMetadataSchema,
  loadMessages,
})
