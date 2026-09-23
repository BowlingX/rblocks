import { beforeEach, describe, expect, it } from 'vitest'

import { NodeUsagesQuery } from '#graphql/operations.js'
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
  rowId: `doc-${rowId}`,
  documentTrees: {
    nodes:
      tree === 'page'
        ? [{ __typename: 'PageNode' as const, rowId, name, slugPath: name }]
        : [],
  },
  symbolTrees: {
    nodes:
      tree === 'symbol'
        ? [{ __typename: 'Symbol' as const, rowId, name, slugPath: name }]
        : [],
  },
  templateTrees: { nodes: [] },
})

const variant = {
  rowId: 'var-1',
  displayName: 'Default',
  status: 'published' as const,
  document: location('page', 'home-node', 'home'),
}

beforeEach(() => {
  client = recordingClient()
})

describe('find_usages', () => {
  const findUsages = (args: Partial<FindUsagesInput>) =>
    callTool((server) => registerFindUsagesTool(server, client.gql), {
      nodeRowId: NODE_ID,
      ...args,
    })

  it('names the referencing document and the target of each reference', async () => {
    client.respondWith(
      answer(NodeUsagesQuery, {
        treeNodeUsages: {
          nodes: [
            {
              __typename: 'AssetReference',
              kind: 'asset',
              inDraft: true,
              inPublished: true,
              variant,
              assetId: 'asset-1',
              asset: { originalFilename: 'hero.jpg' },
            },
            {
              __typename: 'SymbolReference',
              kind: 'symbol',
              inDraft: true,
              inPublished: false,
              variant,
              document: location('symbol', 'footer-node', 'footer'),
            },
          ],
          pageInfo: { hasNextPage: true, endCursor: 'c2' },
          totalCount: 3,
        },
      }),
    )

    const result = await findUsages({ limit: 2 })

    expect(client.lastCall().variables).toEqual({
      nodeId: NODE_ID,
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
          variant: {
            rowId: 'var-1',
            displayName: 'Default',
            status: 'published',
          },
          target: { assetId: 'asset-1', location: null, name: 'hero.jpg' },
        },
        {
          kind: 'symbol',
          inDraft: true,
          inPublished: false,
          referencedBy: home,
          variant: {
            rowId: 'var-1',
            displayName: 'Default',
            status: 'published',
          },
          target: {
            assetId: null,
            location: {
              treeKind: 'symbol',
              nodeRowId: 'footer-node',
              name: 'footer',
              slugPath: 'footer',
            },
            name: 'footer',
          },
        },
      ],
      total: 3,
      nextCursor: 'c2',
    })
  })
})
