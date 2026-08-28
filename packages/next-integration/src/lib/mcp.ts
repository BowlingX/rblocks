import { createMcpEndpoints } from '@rblocks/mcp'

import { serverConfig } from '@/config'
import { assetMetadataSchema } from '@/lib/cms/asset-metadata'
import { documentTypeRegistry } from '@/lib/cms/document-types'
import { schemaRegistry } from '@/lib/cms/schema-registry'
import { EDITOR_PATH, MCP_APP_PATH } from '@/lib/paths'

export function mcpAppOptions(config: {
  BLOCKS_SELF_URL: string
  BLOCKS_MCP_APP_URL?: string | undefined
  BLOCKS_MCP_APP_SECRET: string
}) {
  return {
    url:
      config.BLOCKS_MCP_APP_URL ??
      new URL(MCP_APP_PATH, config.BLOCKS_SELF_URL).href,
    editorUrl: new URL(EDITOR_PATH, config.BLOCKS_SELF_URL).href,
    secret: config.BLOCKS_MCP_APP_SECRET,
  }
}

export const {
  mcp: mcpHandler,
  protectedResource: protectedResourceHandler,
  appVerify: appVerifyHandler,
} = createMcpEndpoints({
  schemaRegistry,
  documentTypeRegistry,
  assetMetadataSchema,
  graphqlEndpoint: serverConfig.BLOCKS_GRAPHQL_URL,
  collabUrl: serverConfig.BLOCKS_COLLAB_URL,
  resource: serverConfig.BLOCKS_MCP_RESOURCE,
  authUrl: serverConfig.BLOCKS_AUTH_URL,
  issuer: serverConfig.BLOCKS_AUTH_ISSUER,
  resourceName: 'Blocks CMS',
  app: mcpAppOptions(serverConfig),
})
