'use client'

import { createClient } from '@rblocks/next/client'

import { assetMetadataSchema } from '@/lib/cms/asset-metadata'
import { collections } from '@/lib/cms/collections'
import { documentTypeRegistry } from '@/lib/cms/document-types'
import { componentRegistry } from '@/lib/cms/registry'

export const { Editor, McpApp } = createClient({
  componentRegistry,
  documentTypeRegistry,
  collections,
  assetMetadataSchema,
})
