import { beforeEach, expect, it } from 'vitest'

import { ItemUsagesQuery, NodeUsagesQuery } from '#graphql/operations.js'
import {
  answer,
  callTool,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'

import type { FindUsagesInput } from './find-usages.js'

import { registerFindUsagesTool } from './find-usages.js'

let client = recordingClient()

const NODE_ID = '0199a000-0000-7000-8000-000000000001'

const location = (tree: 'page' | 'symbol', rowId: string, name: string) => ({
  location: {
    tree: tree === 'page' ? ('document' as const) : ('symbol' as const),
    nodeRowId: rowId,
    name,
    slugPath: name,
  },
})

const variant = {
  rowId: 'var-1',
  displayName: 'Default',
  status: 'published' as const,
  document: location('page', 'home-node', 'home'),
}

const assetUsage = {
  __typename: 'AssetReference' as const,
  kind: 'asset' as const,
  inDraft: true,
  inPublished: true,
  variant,
  sourceItem: null,
  assetId: 'asset-1',
  asset: {
    originalFilename: 'upload',
    assetTrees: { nodes: [{ name: 'hero.jpg' }] },
  },
}

const itemAssetUsage = {
  ...assetUsage,
  inPublished: false,
  variant: null,
  sourceItem: { rowId: 'item-1', collection: { name: 'posts' } },
}

const symbolUsage = {
  __typename: 'SymbolReference' as const,
  kind: 'symbol' as const,
  inDraft: true,
  inPublished: false,
  variant,
  sourceItem: null,
  document: location('symbol', 'footer-node', 'footer'),
}

const variantOut = {
  variantId: 'var-1',
  displayName: 'Default',
  status: 'published',
}

beforeEach(() => {
  client = recordingClient()
})

const findUsages = (args: Partial<FindUsagesInput>) =>
  callTool((server) => registerFindUsagesTool(server, client.gql), {
    nodeRowId: NODE_ID,
    ...args,
  })

it('names the referencing document and the target of each reference', async () => {
  client.respondWith(
    answer(NodeUsagesQuery, {
      treeNodeUsages: {
        nodes: [assetUsage, symbolUsage, itemAssetUsage],
        pageInfo: { hasNextPage: true, endCursor: 'c2' },
        totalCount: 3,
      },
    }),
  )

  const result = await findUsages({ limit: 2 })

  expect(client.lastCall().variables).toEqual({
    nodeIds: [NODE_ID],
    first: 2,
    after: null,
  })
  const home = {
    treeKind: 'page',
    nodeRowId: 'home-node',
    name: 'home',
    slugPath: 'home',
  }
  expect(result.structuredContent).toEqual({
    results: [
      {
        kind: 'asset',
        inDraft: true,
        inPublished: true,
        referencedBy: home,
        referencedByItem: null,
        variant: variantOut,
        target: {
          assetId: 'asset-1',
          location: null,
          item: null,
          name: 'hero.jpg',
        },
      },
      {
        kind: 'symbol',
        inDraft: true,
        inPublished: false,
        referencedBy: home,
        referencedByItem: null,
        variant: variantOut,
        target: {
          assetId: null,
          location: {
            treeKind: 'symbol',
            nodeRowId: 'footer-node',
            name: 'footer',
            slugPath: 'footer',
          },
          item: null,
          name: 'footer',
        },
      },
      {
        kind: 'asset',
        inDraft: true,
        inPublished: false,
        referencedBy: null,
        referencedByItem: { collection: 'posts', itemId: 'item-1' },
        variant: null,
        target: {
          assetId: 'asset-1',
          location: null,
          item: null,
          name: 'hero.jpg',
        },
      },
    ],
    total: 3,
    nextCursor: 'c2',
  })
})

it('lists the references to a collection item', async () => {
  client.respondWith(
    answer(ItemUsagesQuery, {
      collectionItemUsages: {
        nodes: [
          {
            __typename: 'ItemReference' as const,
            kind: 'item' as const,
            inDraft: true,
            inPublished: false,
            variant,
            sourceItem: null,
            itemId: 'post-1',
            item: {
              draftTitle: 'Island hopping',
              collection: { name: 'posts' },
            },
          },
        ],
        pageInfo: { hasNextPage: false, endCursor: null },
        totalCount: 1,
      },
    }),
  )

  const result = await findUsages({ nodeRowId: undefined, itemId: NODE_ID })

  expect(client.lastCall().variables).toMatchObject({ itemIds: [NODE_ID] })
  expect(result.structuredContent).toMatchObject({
    results: [
      {
        kind: 'item',
        referencedBy: { nodeRowId: 'home-node' },
        target: {
          item: { collection: 'posts', itemId: 'post-1' },
          name: 'Island hopping',
        },
      },
    ],
    total: 1,
  })
})
