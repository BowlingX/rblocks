export { lookupValueKey } from '#schema/lookup-options.js'
export { createLookupClient, type LookupClient } from './client.js'
export { createFetchLookupTransport } from './fetch-transport.js'
export { createLookupHandler, type LookupHandlerOptions } from './handler.js'
export { createLocalLookupTransport } from './local-transport.js'
export { createLookupRegistry, missingLookups } from './registry.js'
export {
  LOOKUP_LIMIT_MAX,
  LOOKUP_QUERY_MAX,
  LOOKUP_RESOLVE_MAX,
  LookupError,
  lookupOptionSchema,
  type LookupHandle,
  type LookupRegistry,
  type LookupRequest,
  LookupRequestSchema,
  type LookupResponse,
  type LookupTransport,
} from './types.js'
