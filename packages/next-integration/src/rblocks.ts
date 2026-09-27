import { defineApp } from '@rblocks/next'

import { assetMetadataSchema } from '@/lib/cms/asset-metadata'
import { documentTypeRegistry } from '@/lib/cms/document-types'
import { componentRegistry } from '@/lib/cms/registry'
import { resolve } from '@/lib/cms/resolve'
import { schemaRegistry } from '@/lib/cms/schema-registry'

export const app = defineApp({
  componentRegistry,
  schemaRegistry,
  documentTypeRegistry,
  resolve,
  assetMetadataSchema,
  mcp: {
    resourceName: 'rblocks CMS',
    requiredScopes: [
      'asset:write',
      'audit:read',
      'content:write',
      'user:manage',
    ],
  },
})
