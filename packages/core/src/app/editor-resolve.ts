'use client'

import { useMemo } from 'react'

import type { AssetRecords } from '#cms/assets/asset-records.js'
import type { ResolveAction } from '#cms/external-data/types.js'
import type { CollectionRegistry } from '#schema/collection.js'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { useEditorContentSource } from '#app/apollo'
import { composeResolveAction } from '#cms/external-data/compose-resolve-action.js'
import { ASSET_RESOLVER_NAME, createEditorAssetResolver } from '#fields'
import { createEditorCollectionResolver } from '#fields/collection-query/resolver.js'

const NO_COLLECTIONS: CollectionRegistry = {}

/** The editor's resolve action: assets and collection fields resolve in the browser from the editor's view of drafts, every other resolver through the app. */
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
      createEditorCollectionResolver({
        collections,
        source,
        props: { resolve: withAssets, resolveDocumentHref },
      }),
    ])
  }, [resolve, proxyBase, records, collections, source, resolveDocumentHref])
}
