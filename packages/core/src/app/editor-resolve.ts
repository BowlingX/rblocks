'use client'

import { useMemo } from 'react'

import type { AssetRecords } from '#cms/assets/asset-records.js'
import type { NamedResolver, ResolveAction } from '#cms/external-data/types.js'
import type { VariantContext } from '#cms/static/variant-context.js'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { useEditorContentSource } from '#app/apollo'
import { composeResolveAction } from '#cms/external-data/compose-resolve-action.js'
import { ASSET_RESOLVER_NAME, createEditorAssetResolver } from '#fields'
import {
  COLLECTION_RESOLVER_NAME,
  type CollectionRegistry,
} from '#schema/collection.js'
import {
  DOCUMENTS_RESOLVER_NAME,
  type DocumentTypeRegistry,
} from '#schema/document.js'

/** How document lists read: drafts unless `drafts` is false, each page showing the variant `context` picks; `askForParent` reports lists without a picked parent. */
export interface DocumentListRead {
  drafts?: boolean
  context?: VariantContext
  askForParent?: boolean
}

const NO_COLLECTIONS: CollectionRegistry = {}
const NO_DOCUMENT_TYPES: DocumentTypeRegistry = {}

function lazyResolver(
  name: string,
  load: () => Promise<NamedResolver['adapter']>,
): NamedResolver {
  let adapter: Promise<NamedResolver['adapter']> | undefined
  return {
    name,
    adapter: async (inputs, context) => {
      adapter ??= load()
      return (await adapter)(inputs, context)
    },
  }
}

/** The editor's resolve action: assets, collection and document fields resolve in the browser from drafts, other resolvers through the app. `resolveWith` reads document lists another way. */
export function useEditorResolve({
  resolve,
  proxyBase,
  records,
  collections = NO_COLLECTIONS,
  documentTypes = NO_DOCUMENT_TYPES,
  resolveDocumentHref,
}: {
  resolve: ResolveAction | undefined
  proxyBase: string | undefined
  records: AssetRecords
  collections: CollectionRegistry | undefined
  documentTypes: DocumentTypeRegistry | undefined
  resolveDocumentHref: DocumentHrefResolver | undefined
}) {
  const source = useEditorContentSource()
  return useMemo(() => {
    const assets = {
      name: ASSET_RESOLVER_NAME,
      adapter: createEditorAssetResolver({ proxyBase, records }),
    }
    const withAssets = composeResolveAction(resolve, [assets])
    const props = { resolve: withAssets, resolveDocumentHref }
    const base = composeResolveAction(withAssets, [
      lazyResolver(
        COLLECTION_RESOLVER_NAME,
        async () =>
          (
            await import('#fields/collection-query/resolver.js')
          ).createEditorCollectionResolver({ collections, source, props })
            .adapter,
      ),
    ])
    const resolveWith = (read: DocumentListRead) =>
      composeResolveAction(base, [
        lazyResolver(
          DOCUMENTS_RESOLVER_NAME,
          async () =>
            (
              await import('#fields/document-query/resolver.js')
            ).createEditorDocumentResolver({
              documentTypes,
              source,
              props,
              ...read,
            }).adapter,
        ),
      ])
    return { resolve: resolveWith({}), resolveWith }
  }, [
    resolve,
    proxyBase,
    records,
    collections,
    documentTypes,
    source,
    resolveDocumentHref,
  ])
}
