export {
  collectionCacheTag,
  fetchedDocumentCacheTags,
  pageCacheTag,
  secondsUntilNextWindowFlip,
  slugCacheTags,
  subtreeCacheTag,
  symbolCacheTag,
  symbolSlugCacheTag,
  variantCacheTag,
} from './cache.js'
export {
  createResolveAction,
  type ResolveActionOptions,
} from './create-resolve-action.js'
export type { ResolverFailure } from './resolve-external-fields.js'
export { failureMessage } from '#utils/failure-message.js'
export {
  createPropsResolver,
  type PropsResolverConfig,
  resolveCollectionItems,
  resolveDocumentItems,
} from './resolve-props.js'
export {
  collectStaticExternalData,
  type ResolveFailure,
  type StaticExternalData,
} from './external-collect.js'
export {
  fetchDocumentBySlug,
  fetchSymbolBySlug,
  type FetchOptions,
  type FetchedDocument,
  type FetchedDocumentVariant,
} from './fetch.js'
export type { VariantContext } from './variant-context.js'
export {
  createDocumentMetaResolver,
  type DocumentMetaResolverConfig,
  type MetaResolveFailure,
  type ResolvedDocumentMeta,
} from './metadata.js'
export { StaticPageRenderer } from './renderer.js'
export {
  ClientStaticRenderer,
  type ClientStaticRendererProps,
} from './client-renderer.js'
export {
  collectSymbolRefs,
  inlineSymbols,
  serializeDocument,
  serializeMetaFields,
} from './serialize.js'
export type { StaticDocument, StaticNode } from './types.js'
export type { Permission } from '#gql/graphql.js'
