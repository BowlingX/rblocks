'use client'

import { useMemo } from 'react'

import type { ResolveAction } from '@rblocks/core/cms'
import type { PropsResolverConfig } from '@rblocks/core/cms/static'
import type { Page } from '@rblocks/core/content'
import type { AssetDeliveryRaw, FetchAssetDelivery } from '@rblocks/core/fields'
import type {
  CollectionRegistry,
  DocumentTypeRegistry,
} from '@rblocks/core/schema'

import { useRegistryInput } from '@rblocks/core/app/intl'
import { composeResolveAction } from '@rblocks/core/cms'
import {
  createCollectionResolver,
  createDocumentResolver,
  deliveryByVariant,
} from '@rblocks/core/cms/resolvers'
import { ASSET_RESOLVER_NAME, createAssetResolver } from '@rblocks/core/fields'
import { listsReadDrafts } from '@rblocks/core/internal/app/routes/preview/preview-resolution.js'

import {
  DeliveredAssetsSchema,
  ListPagesSchema,
  type SnapshotArgs,
} from '#tools/render/target.js'

import type { HostBridge } from '../bridge/host-bridge.js'

import { useHostLink } from '../bridge/host-provider.js'
import { textOfToolResult } from '../bridge/tool-result-target.js'
import { type McpAppConfig, useAppConfig } from '../config-context.js'

/** How list fields read: drafts or what is published, each page showing the variant `at` and `variants` pick. */
interface ListRead {
  drafts: boolean
  at: string | null
  variants: string[]
}

/** What the lists of a snapshot read, as in the editor preview; a component preview lists drafts. */
export function listReadOf(snapshot: SnapshotArgs): ListRead {
  if (snapshot.kind === 'component') {
    return { drafts: true, at: null, variants: [] }
  }
  return {
    drafts: listsReadDrafts(snapshot),
    at: snapshot.context.at ?? null,
    variants: (snapshot.context.variants ?? []).filter((id) => id != null),
  }
}

/** The server parsed the items with the app's schemas; only the page shape is checked again here. */
async function readPages<I>(
  bridge: HostBridge,
  kind: 'collections' | 'documents',
  queries: readonly unknown[],
  { drafts, at, variants }: ListRead,
  signal: AbortSignal | undefined,
): Promise<PromiseSettledResult<Page<I>>[]> {
  const result = await bridge.callTool(
    'read_render_lists',
    { drafts, context: { at, variants }, [kind]: queries },
    signal,
  )
  if (result.isError) {
    throw new TypeError(
      textOfToolResult(result) ?? 'The lists could not be read',
    )
  }
  return ListPagesSchema.parse(result.structuredContent)[kind].map((page) =>
    'error' in page
      ? { status: 'rejected', reason: new Error(page.error) }
      : { status: 'fulfilled', value: page as Page<I> },
  )
}

function hostAssetDelivery(bridge: HostBridge): FetchAssetDelivery {
  return async (requests, config, signal) => {
    if (requests.length === 0) return new Map()
    const result = await bridge.callTool(
      'read_render_assets',
      { requests, image: config?.image },
      signal,
    )
    if (result.isError) {
      throw new TypeError(
        textOfToolResult(result) ?? 'The assets could not be read',
      )
    }
    const { assets } = DeliveredAssetsSchema.parse(result.structuredContent)
    return deliveryByVariant(assets as unknown as AssetDeliveryRaw[])
  }
}

const everyConfig = () => true

interface ListResolveOptions extends Pick<
  McpAppConfig['renderer'],
  'resolve' | 'resolveDocumentHref'
> {
  bridge: HostBridge
  collections: CollectionRegistry
  documentTypes: DocumentTypeRegistry
  read: ListRead
}

/** Asset, collection and document fields read through the host as the MCP caller, the way the editor reads them with its session; other resolvers go through the app's action. */
export function createListResolve({
  bridge,
  resolve,
  resolveDocumentHref,
  collections,
  documentTypes,
  read,
}: ListResolveOptions): ResolveAction {
  const props: Omit<PropsResolverConfig, 'cachedResolve'> = {
    resolve: (requests) => local(requests),
    resolveDocumentHref,
  }
  const local = composeResolveAction(resolve, [
    {
      name: ASSET_RESOLVER_NAME,
      adapter: createAssetResolver(hostAssetDelivery(bridge)),
    },
    createCollectionResolver({
      collection: (name) => collections[name],
      read: (queries, { signal }) =>
        readPages(bridge, 'collections', queries, read, signal),
      props,
      declared: everyConfig,
    }),
    createDocumentResolver({
      documentTypes: () => documentTypes,
      read: (queries, { signal }) =>
        readPages(bridge, 'documents', queries, read, signal),
      props,
      declared: everyConfig,
    }),
  ])
  return local
}

const NO_COLLECTIONS: CollectionRegistry = {}
const NO_DOCUMENT_TYPES: DocumentTypeRegistry = {}

/** The renderer's resolve action for `snapshot`, kept while what its lists read stays the same. */
export function useListResolve(snapshot: SnapshotArgs) {
  const { bridge } = useHostLink()
  const { renderer } = useAppConfig()
  const collections = useRegistryInput(renderer.collections ?? NO_COLLECTIONS)
  const documentTypes = useRegistryInput(
    renderer.documentTypeRegistry ?? NO_DOCUMENT_TYPES,
  )
  const { drafts, at, variants } = listReadOf(snapshot)
  const pins = variants.join()
  return useMemo(
    () =>
      bridge
        ? createListResolve({
            bridge,
            resolve: renderer.resolve,
            resolveDocumentHref: renderer.resolveDocumentHref,
            collections,
            documentTypes,
            read: { drafts, at, variants: pins ? pins.split(',') : [] },
          })
        : renderer.resolve,
    [
      bridge,
      renderer.resolve,
      renderer.resolveDocumentHref,
      collections,
      documentTypes,
      drafts,
      at,
      pins,
    ],
  )
}
