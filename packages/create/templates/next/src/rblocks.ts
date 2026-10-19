import { defineApp } from '@rblocks/next'

import { assetMetadataSchema } from '@/lib/cms/asset-metadata'
import { documentTypeRegistry } from '@/lib/cms/document-types'
import { componentRegistry } from '@/lib/cms/registry'
import { resolve } from '@/lib/cms/resolve'

export const app = defineApp({
  preview: true,
  componentRegistry,
  documentTypeRegistry,
  resolve,
  assetMetadataSchema,
  mcp: { resourceName: '{{APP_NAME}}' },
})
