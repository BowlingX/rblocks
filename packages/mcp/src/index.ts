export {
  createMcpEndpoints,
  type McpEndpoints,
  type McpEndpointsOptions,
} from './endpoints.js'
export { MCP_REQUIRED_SCOPES } from './scopes.js'
export {
  createMcpRouteHandler,
  type McpRouteHandlerOptions,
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
export type {
  McpComponentSchema,
  McpSchemaRegistry,
  McpSlotDef,
} from './registry/types.js'
export {
  createJwksVerifier,
  type JwksVerifierOptions,
} from './auth/verifier.js'
export { DEFAULT_SERVER_INFO } from './server.js'
export { BLOCKS_MCP_ICONS } from './brand.js'
