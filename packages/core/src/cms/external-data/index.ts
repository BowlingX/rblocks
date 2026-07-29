export { composeResolveAction } from './compose-resolve-action.js'
export { wrapResolverInput } from './entry.js'
export {
  externalFieldsOf,
  isDescriptorInScope,
  type ScopedFieldPath,
  scopedFieldPaths,
} from './scope.js'
export { createExternalDataStore, type ExternalDataStore } from './store.js'
export type {
  ExternalDataStoreConfig,
  ExternalFieldEntry,
  ExternalPreview,
  ExternalResolver,
  ExternalResolverRegistry,
  NodeExternalData,
  ResolveAction,
  ResolveRequest,
  ResolveResponse,
} from './types.js'
