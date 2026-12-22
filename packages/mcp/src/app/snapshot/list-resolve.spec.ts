import type { ResolveAction } from '@rblocks/core/cms'

import {
  ASSET_RESOLVER_NAME,
  collectionQuery,
  documentQuery,
} from '@rblocks/core/fields'
import {
  COLLECTION_RESOLVER_NAME,
  DOCUMENTS_RESOLVER_NAME,
  defineCollection,
  defineDocument,
  field,
  getFieldMeta,
  resolveErrorOf,
} from '@rblocks/core/schema'
import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { componentTarget, documentTarget } from '#app/__fixtures__/targets.js'
import { ReadAssetsInputSchema } from '#tools/render/read-assets.js'
import { ReadListsInputSchema } from '#tools/render/read-lists.js'

import type { CallToolResult, HostBridge } from '../bridge/host-bridge.js'

import { createListResolve, listReadOf } from './list-resolve.js'

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  publicRead: true,
  fields: z.object({ title: field.string() }),
})

const pageMeta = z.object({ title: field.string() })

const page = defineDocument({ type: 'page', meta: pageMeta })

const configOf = (schema: z.ZodType) =>
  (getFieldMeta(schema) as { resolverConfig: object }).resolverConfig

const postList = configOf(collectionQuery(posts))
const pageList = configOf(documentQuery({ page: pageMeta }))

const post = {
  id: 'p1',
  data: { title: 'Two sides of Mykonos' },
  revision: 1,
  status: 'draft',
  orderIndex: null,
  createdAt: '2026-10-24T00:00:00Z',
  updatedAt: '2026-10-24T00:00:00Z',
  publishedAt: null,
  tree: null,
}

const homepage = { id: 'd1', type: 'page', name: 'Homepage', data: {} }

function bridgeAnswering(answer: (args: Record<string, unknown>) => unknown) {
  const callTool = vi.fn(
    async (_name: string, args: Record<string, unknown>) => {
      ReadListsInputSchema.parse(args)
      return answer(args) as CallToolResult
    },
  )
  return { bridge: { callTool } as unknown as HostBridge, callTool }
}

const listsOf = (args: Record<string, unknown>) => ({
  content: [],
  structuredContent: {
    collections: args['collections']
      ? [{ items: [post], nextCursor: null }]
      : [],
    documents: args['documents']
      ? [{ items: [homepage], nextCursor: null }]
      : [],
  },
})

function listResolve(
  bridge: HostBridge,
  base = vi.fn<ResolveAction>(async () => []),
) {
  return {
    base,
    resolve: createListResolve({
      bridge,
      resolve: base,
      resolveDocumentHref: undefined,
      collections: { posts },
      documentTypes: { page },
      read: { drafts: true, at: null, variants: ['v1'] },
    }),
  }
}

describe('listReadOf', () => {
  it('lists drafts for a draft snapshot, pinning its variant', () => {
    expect(listReadOf(documentTarget().snapshot)).toEqual({
      drafts: true,
      at: null,
      variants: ['v1'],
    })
  })

  it('lists what is published for a published snapshot or a template with published symbols', () => {
    const published = listReadOf({
      kind: 'document',
      documentId: 'd1',
      context: { at: '2031-01-01T00:00:00Z' },
      published: true,
    })
    expect(published).toEqual({
      drafts: false,
      at: '2031-01-01T00:00:00Z',
      variants: [],
    })
    const template = listReadOf({
      kind: 'document',
      documentId: 't1',
      context: { at: null, variants: ['v2'] },
      published: false,
      publishedSymbols: true,
    })
    expect(template).toMatchObject({ drafts: false })
  })

  it('lists drafts for a component preview', () => {
    expect(listReadOf(componentTarget().snapshot)).toEqual({
      drafts: true,
      at: null,
      variants: [],
    })
  })
})

describe('createListResolve', () => {
  it('reads list fields through the host and forwards other resolvers to the app', async () => {
    const { bridge, callTool } = bridgeAnswering(listsOf)
    const base = vi.fn<ResolveAction>(async () => [{ data: [7] }])
    const { resolve } = listResolve(bridge, base)

    const [list, pages, stock] = await resolve([
      {
        resolver: COLLECTION_RESOLVER_NAME,
        inputs: [{ config: postList, value: {} }],
      },
      {
        resolver: DOCUMENTS_RESOLVER_NAME,
        inputs: [{ config: pageList, value: {} }],
      },
      { resolver: 'stock', inputs: [{ sku: 'a' }] },
    ])

    expect(list).toEqual({ data: [{ items: [post], nextCursor: null }] })
    expect(pages).toEqual({ data: [{ items: [homepage], nextCursor: null }] })
    expect(stock).toEqual({ data: [7] })
    expect(base).toHaveBeenCalledWith([
      { resolver: 'stock', inputs: [{ sku: 'a' }] },
    ])
    expect(callTool).toHaveBeenCalledWith(
      'read_render_lists',
      {
        drafts: true,
        context: { at: null, variants: ['v1'] },
        collections: [expect.objectContaining({ collection: 'posts' })],
      },
      expect.any(AbortSignal),
    )
    expect(callTool).toHaveBeenCalledWith(
      'read_render_lists',
      {
        drafts: true,
        context: { at: null, variants: ['v1'] },
        documents: [
          expect.objectContaining({
            where: expect.objectContaining({ $type: 'page' }),
          }),
        ],
      },
      expect.any(AbortSignal),
    )
  })

  it('reads assets through the host, each placement getting its own rendition', async () => {
    const id = '0199d0a0-0000-7000-8000-000000000001'
    const callTool = vi.fn(async (_name: string, args: object) => {
      const { requests } = ReadAssetsInputSchema.parse(args)
      return {
        content: [],
        structuredContent: {
          assets: requests.map((request) => ({
            id: request.id,
            transform: request.transform ?? null,
            src: 'signed',
            sources: [],
          })),
        },
      }
    })
    const { resolve, base } = listResolve({ callTool } as unknown as HostBridge)

    const [assets] = await resolve([
      {
        resolver: ASSET_RESOLVER_NAME,
        inputs: [{ value: { $asset: true, id, kind: 'image' } }],
      },
    ])

    expect(assets).toEqual({
      data: [expect.objectContaining({ id, src: 'signed' })],
    })
    expect(callTool).toHaveBeenCalledWith(
      'read_render_assets',
      { requests: [{ id }] },
      expect.any(AbortSignal),
    )
    expect(base).not.toHaveBeenCalled()
  })

  it('fails the fields of a refused read with the reason the server gave', async () => {
    const { bridge } = bridgeAnswering(() => ({
      isError: true,
      content: [{ type: 'text', text: 'This token cannot read drafts.' }],
    }))
    const { resolve } = listResolve(bridge)

    const [list] = await resolve([
      {
        resolver: COLLECTION_RESOLVER_NAME,
        inputs: [{ config: postList, value: {} }],
      },
    ])

    expect(resolveErrorOf(list?.data?.[0])).toBe(
      'This token cannot read drafts.',
    )
  })
})
