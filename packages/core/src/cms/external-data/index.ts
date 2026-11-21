export { composeResolveAction } from './compose-resolve-action.js'
export { wrapResolverInput } from './entry.js'
export {
  anyExternalFieldInScope,
  externalFieldsOf,
  isDescriptorInScope,
  type ScopedFieldPath,
  loadableFieldPaths,
  scopedFieldPaths,
} from './scope.js'
export { createExternalDataStore, type ExternalDataStore } from './store.js'
export type {
  ExternalDataStoreConfig,
  ExternalFieldEntry,
  ExternalPreview,
  ExternalResolver,
  NamedResolver,
  NodeExternalData,
  ResolveAction,
  ResolveRequest,
  ResolveResponse,
} from './types.js'
