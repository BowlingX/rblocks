import { expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import { addAssetFolder, addAssetNode } from '../helpers/asset-tree.js'
import { baselineVariantId } from '../helpers/publish.js'
import { committed } from '../helpers/races.js'
import { makePage } from '../helpers/restore.js'
import { seedImageAsset } from '../helpers/storage.js'
import {
  extensionsOf,
  runAuthenticatedGraphQLQuery,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

const TreeNodeUsagesQuery = graphql(`
  query TreeNodeUsages($nodeIds: [UUID!]!) {
    treeNodeUsages(pNodeIds: $nodeIds) {
      nodes {
        ... on AssetReference {
          assetId
        }
      }
      totalCount
    }
  }
`)

test('lists what deleting several nodes together breaks and refuses nodes of several trees', async () => {
  const seeded = await committed(async (client) => {
    const first = await addAssetFolder(client, 'graphql-usage-first')
    const second = await addAssetFolder(client, 'graphql-usage-second', {
      orderIndex: 'a1',
    })
    const assetId = await seedImageAsset(client)
    for (const parentId of [first, second]) {
      await addAssetNode(client, { slug: 'shared.png', assetId, parentId })
    }
    const page = await makePage(client, 'graphql-usage-page')
    await client.query(
      `select app_private.sync_variant_refs($1, '{asset}', array[$2::uuid])`,
      [await baselineVariantId(client, page.documentId), assetId],
    )
    return { first, second, assetId, page: page.nodeId }
  })
  const { headers } = await signedInUser('tree-node-usages')
  const usages = (nodeIds: string[]) =>
    runAuthenticatedGraphQLQuery(TreeNodeUsagesQuery, headers, { nodeIds })

  const one = await usages([seeded.first])
  const both = await usages([seeded.first, seeded.second])
  const mixed = await usages([seeded.first, seeded.page])

  expect(one.data?.treeNodeUsages).toEqual({ nodes: [], totalCount: 0 })
  expect(both.data?.treeNodeUsages).toEqual({
    nodes: [{ assetId: seeded.assetId }],
    totalCount: 1,
  })
  expect(extensionsOf(mixed.errors)).toMatchObject({
    code: 'CONTENT_REQUEST_INVALID',
    reason: 'pNodeIds takes the nodes of one tree',
  })
})
