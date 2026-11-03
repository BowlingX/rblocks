'use client'

import { useMemo } from 'react'

import type { AssetRecords } from '#cms/assets/asset-records.js'
import type { NamedResolver, ResolveAction } from '#cms/external-data/types.js'
import type { PropsResolverConfig } from '#cms/static/resolve-props.js'
import type { ContentSource } from '#content/source.js'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { useEditorContentSource } from '#app/apollo/editor-content-source.jsx'
import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { composeResolveAction } from '#cms/external-data/compose-resolve-action.js'
import {
  type VariantContext,
  variantContextInput,
} from '#cms/static/variant-context.js'
import { ASSET_RESOLVER_NAME } from '#fields/asset/control-names.js'
import { createEditorAssetResolver } from '#fields/asset/resolver.js'
import {
  COLLECTION_RESOLVER_NAME,
  type CollectionRegistry,
} from '#schema/collection.js'
import {
  DOCUMENTS_RESOLVER_NAME,
  type DocumentTypeRegistry,
} from '#schema/document.js'

/** How collection and document lists read: drafts unless `drafts` is false, each page showing the variant `context` picks. */
export interface DocumentListRead {
  drafts?: boolean
  context?: VariantContext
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

interface ListSources {
  collections: CollectionRegistry
  documentTypes: DocumentTypeRegistry
  source: ContentSource
  props: Omit<PropsResolverConfig, 'cachedResolve'>
}

function listResolvers(
  { collections, documentTypes, source, props }: ListSources,
  { drafts = true, context }: DocumentListRead,
) {
  return [
    lazyResolver(
      COLLECTION_RESOLVER_NAME,
      async () =>
        (
          await import('#fields/collection-query/resolver.js')
        ).createEditorCollectionResolver({ collections, source, props, drafts })
          .adapter,
    ),
    lazyResolver(
      DOCUMENTS_RESOLVER_NAME,
      async () =>
        (
          await import('#fields/document-query/resolver.js')
        ).createEditorDocumentResolver({
          documentTypes,
          source,
          props,
          drafts,
          context,
        }).adapter,
    ),
  ]
}

/** The editor's resolve action: assets, collection and document fields resolve in the browser from drafts, other resolvers through the app. `resolveWith` reads the lists another way. */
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
    // Nested list fields resolve here as well: the app's action refuses the built-ins.
    const resolveWith = (read: DocumentListRead): ResolveAction => {
      const local = composeResolveAction(
        withAssets,
        listResolvers(
          {
            collections,
            documentTypes,
            source,
            props: {
              resolve: (requests) => local(requests),
              resolveDocumentHref,
            },
          },
          read,
        ),
      )
      return local
    }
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

/** The workspace resolve action with lists read as `read` asks, kept while the read's values stay the same. */
export function useListResolve(read: DocumentListRead | null) {
  const { resolve, resolveWith } = useWorkspaceConfig()
  const active = read !== null
  const drafts = read?.drafts ?? true
  const { at, variants } = variantContextInput(read?.context)
  const pins = variants?.join() ?? ''
  return useMemo(
    () =>
      active && resolveWith
        ? resolveWith({
            drafts,
            context: { at, variants: pins ? pins.split(',') : [] },
          })
        : resolve,
    [active, drafts, at, pins, resolve, resolveWith],
  )
}
