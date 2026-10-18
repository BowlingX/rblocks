import type { ResolveAction, SchemaRegistry } from '#cms'
import type { PropsResolverConfig } from '#cms/static/resolve-props.js'
import type {
  CollectionRegistry,
  CollectionSchema,
  DocumentTypeRegistry,
} from '#schema'

import { composeResolveAction } from '#cms/external-data/compose-resolve-action.js'
import {
  createBuiltinResolvers,
  createCollectionResolver,
  createDocumentResolver,
  declaredIn,
} from '#cms/resolvers'
import {
  resolveCollectionItems,
  resolveDocumentItems,
} from '#cms/static/resolve-props.js'
import {
  createCollectionBatchReader,
  createCollectionClient,
  createDocumentBatchReader,
  createDocumentClient,
  type CollectionItem,
  type ContentSource,
  type DocumentItem,
  type DocumentWithProps,
  type ItemResolvePath,
  type ItemWithProps,
  type MetasOf,
} from '#content'
import { COLLECTION_RESOLVER_NAME, DOCUMENTS_RESOLVER_NAME } from '#schema'

import { PreviewAccessError, type PreviewSession } from '../index.js'

function previewCollection<C extends CollectionSchema>(
  collection: C,
  source: ContentSource,
  collections: CollectionRegistry,
  props: PropsResolverConfig,
) {
  const {
    find,
    findOne,
    get,
    count,
    iterate,
    [Symbol.asyncIterator]: iterator,
  } = createCollectionClient(collection, source, { drafts: true, collections })
  return {
    collection,
    find,
    findOne,
    get,
    count,
    iterate,
    [Symbol.asyncIterator]: iterator,
    resolve: <
      I extends { id: string; data: object },
      const R extends ItemResolvePath<C, I> = ItemResolvePath<C, I> &
        keyof I['data'],
    >(
      items: readonly I[],
      paths?: readonly R[],
    ) =>
      resolveCollectionItems(
        collection,
        items,
        paths,
        props,
      ) as unknown as Promise<ItemWithProps<C, I, R>[]>,
  }
}

function previewDocuments<R extends DocumentTypeRegistry>(
  registry: R,
  source: ContentSource,
  session: PreviewSession,
  props: PropsResolverConfig,
) {
  return {
    ...createDocumentClient(registry, source, {
      drafts: true,
      context: session.context,
    }),
    resolve: <
      I extends DocumentItem<MetasOf<R>>,
      const P extends keyof I['data'] & string = keyof I['data'] & string,
    >(
      items: readonly I[],
      paths?: readonly P[],
    ) =>
      resolveDocumentItems(registry, items, paths, props) as Promise<
        DocumentWithProps<MetasOf<R>, I, P>[]
      >,
  }
}

/** A read-only, uncached runtime. Its source and nested resolvers all carry the same editor authorization. */
export function createPreviewRuntime<
  C extends CollectionRegistry,
  D extends DocumentTypeRegistry,
>(options: {
  session: PreviewSession
  endpoint: string
  collections: C
  documentTypeRegistry: D
  schemaRegistry: SchemaRegistry
  resolve: ResolveAction
  resolveDocumentHref?: PropsResolverConfig['resolveDocumentHref']
  onFailures?: PropsResolverConfig['onFailures']
}) {
  const {
    session,
    endpoint,
    collections,
    documentTypeRegistry,
    schemaRegistry,
  } = options
  let invalid = false
  const tokens = {
    getAccessToken: () => {
      if (invalid || session.identity.expiresAt <= Date.now() / 1000)
        throw new PreviewAccessError()
      return Promise.resolve(session.accessToken)
    },
    invalidate: () => {
      invalid = true
    },
  }
  const source: ContentSource = {
    endpoint,
    tokens,
    fetchInit: { cache: 'no-store' },
  }
  const props: PropsResolverConfig = {
    resolve: (requests) => resolve(requests),
    resolveDocumentHref: options.resolveDocumentHref,
    onFailures: options.onFailures,
  }
  const declared = [
    ...Object.values(schemaRegistry),
    ...Object.values(documentTypeRegistry),
  ]
  const resolve = composeResolveAction(options.resolve, [
    ...createBuiltinResolvers({
      endpoint,
      tokenClient: tokens,
      fetchFn: (input, init) => fetch(input, { ...init, cache: 'no-store' }),
    }),
    createCollectionResolver({
      collection: (name) => collections[name],
      read: (queries) =>
        createCollectionBatchReader(source, collections, { drafts: true })(
          queries,
        ) as Promise<
          PromiseSettledResult<{
            items: CollectionItem<CollectionSchema>[]
            nextCursor: string | null
          }>[]
        >,
      declared: declaredIn(declared, COLLECTION_RESOLVER_NAME),
      props,
    }),
    createDocumentResolver({
      documentTypes: () => documentTypeRegistry,
      read: (queries) =>
        createDocumentBatchReader(source, documentTypeRegistry, {
          drafts: true,
          context: session.context,
        })(queries),
      declared: declaredIn(declared, DOCUMENTS_RESOLVER_NAME),
      props,
    }),
  ])
  return {
    source,
    context: session.context,
    resolve,
    props,
    content: {
      collections: Object.fromEntries(
        Object.entries(collections).map(([name, collection]) => [
          name,
          previewCollection(collection, source, collections, props),
        ]),
      ) as {
        [K in keyof C]: ReturnType<typeof previewCollection<C[K]>>
      },
      documents: previewDocuments(documentTypeRegistry, source, session, props),
    },
  }
}

export type PreviewRuntime<
  C extends CollectionRegistry = CollectionRegistry,
  D extends DocumentTypeRegistry = DocumentTypeRegistry,
> = ReturnType<typeof createPreviewRuntime<C, D>>
