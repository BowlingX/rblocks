import { beforeEach, describe, expect, it } from 'vitest'

import type { FindAssetsInput } from './find-assets.js'

import {
  BrowseAssetsQuery,
  SearchAssetsQuery,
} from '../../graphql/operations.js'
import { STAMPS } from '../__fixtures__/stamps.js'
import { answer, callTool, recordingClient } from '../tool-harness.js'
import { registerAssetTools } from './find-assets.js'

let client = recordingClient()

function findAssets(args: FindAssetsInput) {
  return callTool((server) => registerAssetTools(server, client.gql), args)
}

function assetNode(rowId: string, slugPath: string, parentId?: string) {
  return {
    __typename: 'AssetNode' as const,
    rowId,
    name: 'Hero shot',
    slugPath,
    ...STAMPS,
    ...(parentId ? { parentId } : {}),
    asset: {
      __typename: 'ImageAsset' as const,
      rowId: `asset-${rowId}`,
      category: 'image' as const,
      state: 'ready' as const,
      contentType: 'image/png',
      originalFilename: 'hero-shot.png',
      tags: [],
      customMetadata: {},
      width: 1600,
      height: 900,
      thumbhash: 'abc123',
    },
  }
}

const FOLDERS = [
  {
    rowId: 'f1',
    name: 'Marketing',
    slugPath: 'marketing',
    parentId: null,
    ...STAMPS,
  },
  {
    rowId: 'f2',
    name: 'Crete',
    slugPath: 'marketing/crete',
    parentId: 'f1',
    ...STAMPS,
  },
]

beforeEach(() => {
  client = recordingClient()
})

describe('find_assets', () => {
  it('lists assets from every folder and names the folders holding them', async () => {
    client.respondWith(
      answer(BrowseAssetsQuery, {
        assetFolderSubtree: {
          nodes: FOLDERS,
          pageInfo: { hasNextPage: false },
        },
        assetSubtreeNodes: {
          nodes: [assetNode('n1', 'marketing/crete/hero-shot.png', 'f2')],
          pageInfo: { hasNextPage: false, endCursor: 'c1' },
          totalCount: 1,
        },
      }),
    )

    const result = await findAssets({})

    expect(client.sent[0]!.query).toContain('McpBrowseAssets')
    // The bug this replaces: a root listing that stopped at the tree root
    // reported nothing at all for a library whose assets all live in folders.
    expect(result.structuredContent).toEqual({
      folders: [
        {
          nodeRowId: 'f1',
          name: 'Marketing',
          slugPath: 'marketing',
          ...STAMPS,
        },
        {
          nodeRowId: 'f2',
          name: 'Crete',
          slugPath: 'marketing/crete',
          parentId: 'f1',
          ...STAMPS,
        },
      ],
      results: [
        {
          nodeRowId: 'n1',
          name: 'Hero shot',
          slugPath: 'marketing/crete/hero-shot.png',
          parentId: 'f2',
          assetId: 'asset-n1',
          kind: 'image',
          state: 'ready',
          contentType: 'image/png',
          originalFilename: 'hero-shot.png',
          altText: undefined,
          tags: [],
          customMetadata: {},
          width: 1600,
          height: 900,
          ...STAMPS,
          thumbhash: 'abc123',
        },
      ],
      total: 1,
    })
  })

  it('reports what is nested inside the browsed folder, and where the folder list stops', async () => {
    client.respondWith(
      answer(BrowseAssetsQuery, {
        assetFolderSubtree: {
          nodes: FOLDERS,
          pageInfo: { hasNextPage: true },
        },
        assetSubtreeNodes: {
          nodes: [],
          pageInfo: { hasNextPage: true, endCursor: 'c2' },
          totalCount: 90,
        },
      }),
    )

    const result = await findAssets({
      folder: 'f1',
      category: 'image',
      limit: 1,
    })

    expect(client.sent[0]!.variables).toMatchObject({
      folder: 'f1',
      category: ['image'],
      limit: 1,
      cursor: null,
      withFolders: true,
    })
    expect(result.structuredContent).toMatchObject({
      folders: [{ nodeRowId: 'f1' }, { nodeRowId: 'f2' }],
      foldersTruncated: true,
      total: 90,
      nextCursor: 'c2',
    })
  })

  it('drops the folder tree from follow-up pages, which cannot discover new ids', async () => {
    client.respondWith(
      answer(BrowseAssetsQuery, {
        assetSubtreeNodes: {
          nodes: [],
          pageInfo: { hasNextPage: false, endCursor: null },
          totalCount: 90,
        },
      }),
    )

    const result = await findAssets({ folder: 'f1', cursor: 'c2' })

    expect(client.sent[0]!.variables).toMatchObject({
      withFolders: false,
      cursor: 'c2',
    })
    expect(result.structuredContent).not.toHaveProperty('folders')
  })

  it('refuses a folder id the library does not hold', async () => {
    client.respondWith(
      answer(BrowseAssetsQuery, {
        assetFolderSubtree: { nodes: [], pageInfo: { hasNextPage: false } },
        assetSubtreeNodes: {
          nodes: [],
          pageInfo: { hasNextPage: false, endCursor: null },
          totalCount: 0,
        },
      }),
    )

    const result = await findAssets({ folder: 'nope' })

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain('No asset folder "nope"')
  })

  it('searches the whole tree instead of browsing when a term is given', async () => {
    client.respondWith(
      answer(SearchAssetsQuery, {
        assetSearchNodes: {
          nodes: [assetNode('n1', 'marketing/crete/hero-shot.png', 'f2')],
          pageInfo: { hasNextPage: false, endCursor: null },
          totalCount: 1,
        },
      }),
    )

    const result = await findAssets({ query: '  hero  ', cursor: 'c1' })

    expect(client.sent[0]!.query).toContain('McpSearchAssets')
    expect(client.sent[0]!.variables).toMatchObject({
      search: 'hero',
      cursor: 'c1',
    })
    // width/height/thumbhash are what let a page reserve space before the
    // image loads; they live on ImageAsset, not on the Asset interface.
    // `assetId` is the asset's own row — `nodeRowId` addresses the library
    // entry holding it, and writing that one into a prop resolves to nothing.
    expect(result.structuredContent).toMatchObject({
      results: [
        {
          nodeRowId: 'n1',
          assetId: 'asset-n1',
          kind: 'image',
          state: 'ready',
          slugPath: 'marketing/crete/hero-shot.png',
          width: 1600,
          height: 900,
          thumbhash: 'abc123',
        },
      ],
      total: 1,
    })
    expect(result.structuredContent).not.toHaveProperty('folders')
  })
})
