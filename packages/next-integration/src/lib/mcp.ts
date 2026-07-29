import { createMcpEndpoints } from '@rblocks/mcp'

import { serverConfig } from '@/config'
import { assetMetadataSchema } from '@/lib/cms/asset-metadata'
import { documentTypeRegistry } from '@/lib/cms/document-types'
import { schemaRegistry } from '@/lib/cms/schema-registry'

export const { mcp: mcpHandler, protectedResource: protectedResourceHandler } =
  createMcpEndpoints({
    schemaRegistry,
    documentTypeRegistry,
    assetMetadataSchema,
    graphqlEndpoint: serverConfig.BLOCKS_GRAPHQL_URL,
    collabUrl: serverConfig.BLOCKS_COLLAB_URL,
    resource: serverConfig.BLOCKS_MCP_RESOURCE,
    authUrl: serverConfig.BLOCKS_AUTH_URL,
    issuer: serverConfig.BLOCKS_AUTH_ISSUER,
    resourceName: 'Blocks CMS',
  })
