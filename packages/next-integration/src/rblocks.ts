import { defineApp } from '@rblocks/next'

import { assetMetadataSchema } from '@/lib/cms/asset-metadata'
import { documentTypeRegistry } from '@/lib/cms/document-types'
import { offerLookups } from '@/lib/cms/lookups/offer.resolvers'
import { componentRegistry } from '@/lib/cms/registry'
import { resolve } from '@/lib/cms/resolve'
import { schemaRegistry } from '@/lib/cms/schema-registry'

export const app = defineApp({
  componentRegistry,
  schemaRegistry,
  documentTypeRegistry,
  resolve,
  lookups: offerLookups,
  assetMetadataSchema,
  mcp: {
    resourceName: 'rblocks CMS',
  },
})
