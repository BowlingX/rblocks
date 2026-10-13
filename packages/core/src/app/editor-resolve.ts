'use client'

import { useMemo } from 'react'

import type { AssetRecords } from '#cms/assets/asset-records.js'
import type { NamedResolver, ResolveAction } from '#cms/external-data/types.js'
import type { createEditorCollectionResolver } from '#fields/collection-query/resolver.js'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { useEditorContentSource } from '#app/apollo'
import { composeResolveAction } from '#cms/external-data/compose-resolve-action.js'
import { ASSET_RESOLVER_NAME, createEditorAssetResolver } from '#fields'
import {
  COLLECTION_RESOLVER_NAME,
  type CollectionRegistry,
} from '#schema/collection.js'

const NO_COLLECTIONS: CollectionRegistry = {}

function lazyCollectionResolver(
  options: Parameters<typeof createEditorCollectionResolver>[0],
): NamedResolver {
  let adapter: Promise<NamedResolver['adapter']> | undefined
  return {
    name: COLLECTION_RESOLVER_NAME,
    adapter: async (inputs, context) => {
      adapter ??= import('#fields/collection-query/resolver.js').then(
        (loaded) => loaded.createEditorCollectionResolver(options).adapter,
      )
      return (await adapter)(inputs, context)
    },
  }
}

/** The editor's resolve action: assets and collection fields resolve in the browser from drafts, other resolvers through the app. */
export function useEditorResolve({
  resolve,
  proxyBase,
  records,
  collections = NO_COLLECTIONS,
  resolveDocumentHref,
}: {
  resolve: ResolveAction | undefined
  proxyBase: string | undefined
  records: AssetRecords
  collections: CollectionRegistry | undefined
  resolveDocumentHref: DocumentHrefResolver | undefined
}) {
  const source = useEditorContentSource()
  return useMemo(() => {
    const assets = {
      name: ASSET_RESOLVER_NAME,
      adapter: createEditorAssetResolver({ proxyBase, records }),
    }
    const withAssets = composeResolveAction(resolve, [assets])
    return composeResolveAction(withAssets, [
      lazyCollectionResolver({
        collections,
        source,
        props: { resolve: withAssets, resolveDocumentHref },
      }),
    ])
  }, [resolve, proxyBase, records, collections, source, resolveDocumentHref])
}
