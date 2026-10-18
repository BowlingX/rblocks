import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import { resolveDocumentItems } from '@rblocks/core/cms/static'
import {
  collectionCacheTag,
  createDocumentClient,
  type DocumentCountArgs,
  type DocumentFind,
  type DocumentItem,
  documentItemTags,
  type DocumentMetas,
  type DocumentQuery,
  type DocumentTypeKey,
  documentReads,
  documentsCacheTag,
  type DocumentWithProps,
  identifiesDocument,
  type MetasOf,
  type Page,
  type VariantContext,
  withinCollections,
} from '@rblocks/core/content'

import { appById } from '#apps.js'
import { cacheTag } from '#cache-tags.js'
import {
  normalizedRead,
  readCached,
  propsConfigOf,
  type ReadMethod,
  taggedRead,
} from '#content/read.js'
import { publishedContentSource } from '#content/source.js'

type Read = DocumentQuery & { cap?: number }

type FoundPage = DocumentItem<DocumentMetas> & {
  ancestors?: DocumentItem<DocumentMetas>[]
}

export type PublishedContext = Pick<VariantContext, 'at'>

export function listingTags(
  registry: DocumentTypeRegistry,
  read: Pick<Read, 'where'>,
) {
  return [
    documentsCacheTag(),
    ...withinCollections(registry, read.where).map((name) =>
      collectionCacheTag(name),
    ),
  ]
}

function findTags(
  registry: DocumentTypeRegistry,
  read: Read,
  page: Page<FoundPage>,
) {
  const [found] = page.items
  return found && identifiesDocument(read)
    ? documentItemTags(found)
    : listingTags(registry, read)
}

function normalized(read: Read): Read {
  const { context, ...rest } = normalizedRead(read)
  return context?.at
    ? { ...rest, context: { at: new Date(context.at).toISOString() } }
    : rest
}

async function cachedDocumentRead(
  appId: string,
  method: ReadMethod,
  read: Read,
) {
  'use cache'
  const { documentTypeRegistry } = appById(appId)
  return await taggedRead(
    'documents',
    method,
    () => {
      const client = createDocumentClient(
        documentTypeRegistry,
        publishedContentSource,
      )
      return method === 'find'
        ? client.find(read as never)
        : client.count(read as never)
    },
    (result) =>
      method === 'find'
        ? findTags(documentTypeRegistry, read, result as Page<FoundPage>)
        : listingTags(documentTypeRegistry, read),
  )
}

async function resolveItems(
  appId: string,
  items: readonly DocumentItem<DocumentMetas>[],
  paths: readonly string[] | undefined,
) {
  'use cache'
  cacheTag(documentsCacheTag())
  return await resolveDocumentItems(
    appById(appId).documentTypeRegistry,
    items,
    paths,
    propsConfigOf(appId, 'pages'),
  )
}

export function cachedDocuments<R extends DocumentTypeRegistry>(appId: string) {
  const find = ((args: Read = {}) =>
    readCached('documents', 'find', () =>
      cachedDocumentRead(appId, 'find', normalized(args)),
    )) as DocumentFind<MetasOf<R>, PublishedContext>
  return {
    find,
    count: <
      const T extends DocumentTypeKey<MetasOf<R>> = DocumentTypeKey<MetasOf<R>>,
    >(
      args: DocumentCountArgs<MetasOf<R>, PublishedContext, T> = {},
    ) =>
      readCached('documents', 'count', () =>
        cachedDocumentRead(appId, 'count', normalized(args)),
      ) as Promise<number>,
    ...documentReads(find),
    /** The pages with their meta fields, or those in `paths`, shaped like component props under `props`; published field resolution is cached independently of the read. */
    resolve: <
      I extends DocumentItem<MetasOf<R>>,
      const P extends keyof I['data'] & string = keyof I['data'] & string,
    >(
      items: readonly I[],
      paths?: readonly P[],
    ) =>
      resolveItems(appId, items, paths) as Promise<
        DocumentWithProps<MetasOf<R>, I, P>[]
      >,
  }
}

export type CachedDocuments<R extends DocumentTypeRegistry> = ReturnType<
  typeof cachedDocuments<R>
>
