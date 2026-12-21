import { memoize } from 'es-toolkit'

import type { ResolveAction } from '#cms'
import type { PropsResolverConfig } from '#cms/static/resolve-props.js'
import type { PreviewContext } from '#preview'
import type {
  CollectionRegistry,
  CollectionSchema,
  DocumentTypeRegistry,
} from '#schema'

import { composeResolveAction } from '#cms/external-data/compose-resolve-action.js'
import { createBuiltinResolvers } from '#cms/resolvers'
import { fetchDocumentBySlug, fetchSymbolBySlug } from '#cms/static/fetch.js'
import {
  resolveCollectionItems,
  resolveDocumentItems,
} from '#cms/static/resolve-props.js'
import {
  type CollectionItemsResolve,
  collectionReads,
  createCollectionClient,
  createDocumentClient,
  type ContentSource,
  type DocumentItemsResolve,
  type MetasOf,
} from '#content'
import { createEditorCollectionResolver } from '#fields/collection-query/resolver.js'
import { createEditorDocumentResolver } from '#fields/document-query/resolver.js'
import { COLLECTION_RESOLVER_NAME, DOCUMENTS_RESOLVER_NAME } from '#schema'

import type { previewSource } from './source.js'

function previewCollection<C extends CollectionSchema>(
  collection: C,
  source: ContentSource,
  collections: CollectionRegistry,
  props: PropsResolverConfig,
) {
  const { find, count } = createCollectionClient(collection, source, {
    drafts: true,
    collections,
  })
  const resolve: CollectionItemsResolve<C> = (items, paths) =>
    resolveCollectionItems(collection, items, paths, props) as never
  return { collection, find, count, ...collectionReads(find), resolve }
}

function previewDocuments<R extends DocumentTypeRegistry>(
  registry: R,
  source: ContentSource,
  context: PreviewContext,
  props: PropsResolverConfig,
) {
  const resolve: DocumentItemsResolve<MetasOf<R>> = (items, paths) =>
    resolveDocumentItems(registry, items, paths, props) as never
  return {
    ...createDocumentClient(registry, source, { drafts: true, context }),
    resolve,
  }
}

/** A read-only, uncached runtime for one request. Its reads and nested resolvers share `source` and `context`. */
interface PreviewRuntimeOptions<
  C extends CollectionRegistry,
  D extends DocumentTypeRegistry,
> {
  context: PreviewContext
  source: ReturnType<typeof previewSource>
  collections: C
  documentTypeRegistry: D
  /** Admits the resolver configs of fields the app's schemas declare. */
  declared: (resolver: string) => (config: object) => boolean
  resolve: ResolveAction
  resolveDocumentHref?: PropsResolverConfig['resolveDocumentHref']
  onFailures?: PropsResolverConfig['onFailures']
}

const oncePerSlug = <T>(read: (slug: string) => T): ((slug: string) => T) =>
  memoize(read)

export function createPreviewRuntime<
  C extends CollectionRegistry,
  D extends DocumentTypeRegistry,
>(options: PreviewRuntimeOptions<C, D>) {
  const { context, source, collections, documentTypeRegistry, declared } =
    options
  const props: PropsResolverConfig = {
    resolve: (requests) => resolve(requests),
    resolveDocumentHref: options.resolveDocumentHref,
    onFailures: options.onFailures,
  }
  const resolve = composeResolveAction(options.resolve, [
    ...createBuiltinResolvers({
      endpoint: source.endpoint,
      tokenClient: source.tokens,
      fetchFn: (input, init) => fetch(input, { ...init, ...source.fetchInit }),
    }),
    createEditorCollectionResolver({
      collections,
      source,
      props,
      declared: declared(COLLECTION_RESOLVER_NAME),
    }),
    createEditorDocumentResolver({
      documentTypes: documentTypeRegistry,
      source,
      props,
      context,
      declared: declared(DOCUMENTS_RESOLVER_NAME),
    }),
  ])
  const drafts = { ...source, drafts: true, context }
  return {
    resolve,
    props,
    page: oncePerSlug((slug) => fetchDocumentBySlug(slug, drafts)),
    symbol: oncePerSlug((slug) => fetchSymbolBySlug(slug, drafts)),
    content: {
      collections: Object.fromEntries(
        Object.entries(collections).map(([name, collection]) => [
          name,
          previewCollection(collection, source, collections, props),
        ]),
      ) as unknown as {
        [K in keyof C]: ReturnType<typeof previewCollection<C[K]>>
      },
      documents: previewDocuments(documentTypeRegistry, source, context, props),
    },
  }
}
