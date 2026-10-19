import { defineApp } from '@rblocks/next'

import { assetMetadataSchema } from '@/lib/cms/asset-metadata'
import { collections } from '@/lib/cms/collections'
import { documentTypeRegistry } from '@/lib/cms/document-types'
import { offerLookups } from '@/lib/cms/lookups/offer.resolvers'
import { componentRegistry } from '@/lib/cms/registry'
import { resolve } from '@/lib/cms/resolve'
import { schemaRegistry } from '@/lib/cms/schema-registry'

export const app = defineApp({
  preview: true,
  componentRegistry,
  schemaRegistry,
  documentTypeRegistry,
  collections,
  resolve,
  lookups: offerLookups,
  assetMetadataSchema,
  mcp: {
    resourceName: 'rblocks CMS',
  },
})
