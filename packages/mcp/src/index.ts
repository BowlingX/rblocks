export {
  createMcpEndpoints,
  type McpEndpoints,
  type McpEndpointsOptions,
} from './endpoints.js'
export { MCP_REQUIRED_SCOPES, type McpScope } from './scopes.js'
export {
  createMcpRouteHandler,
  type McpRouteHandlerOptions,
  type McpServerOptions,
} from './handler.js'
export {
  buildProtectedResourceMetadata,
  createProtectedResourceMetadataHandler,
  type ProtectedResourceMetadataOptions,
} from './protected-resource.js'
export {
  projectComponentSchema,
  projectSchemaRegistry,
  type ComponentDescriptor,
  type SlotDescriptor,
} from './registry/project-schema.js'
export {
  createJwksVerifier,
  type JwksVerifierOptions,
} from './auth/verifier.js'
export {
  createExchangeState,
  type ExchangeClient,
  type ExchangeState,
} from './auth/backend-token.js'
export { DEFAULT_SERVER_INFO } from './server.js'
export {
  MCP_APP_VERIFY_PATH,
  type McpAppOptions,
} from './tools/render/app-options.js'
export { createMcpAppVerifyHandler } from './app-verify.js'
export { BLOCKS_MCP_ICONS } from './brand.js'
