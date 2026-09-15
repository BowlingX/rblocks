import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  becomeUser,
  openOwnerClient,
  withRootDb,
} from '../helpers/pg-session.js'
import { seedAssetRow } from '../helpers/storage.js'
import {
  createTestUser,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  setup,
} from '../helpers/utils.js'

setup()

const AddAssetNodeMutation = graphql(`
  mutation AddAssetNode(
    $parentId: UUID
    $slug: String!
    $nodeType: AssetTreeNodeType
    $assetId: UUID
    $orderIndex: String
    $name: String
  ) {
    addAssetNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pNodeType: $nodeType
        pAssetId: $assetId
        pOrderIndex: $orderIndex
        pName: $name
      }
    ) {
      result {
        ... on AssetFolder {
          rowId
          parentId
          slug
          slugPath
          nodeType
          name
        }
        ... on AssetNode {
          rowId
          parentId
          slug
          slugPath
          nodeType
          assetId
          name
        }
      }
    }
  }
`)

const MoveAssetNodeMutation = graphql(`
  mutation MoveAssetNode($nodeId: UUID!, $newParentId: UUID) {
    moveAssetNode(input: { pNodeId: $nodeId, pNewParentId: $newParentId }) {
      result {
        ... on AssetFolder {
          rowId
          parentId
          slugPath
        }
        ... on AssetNode {
          rowId
          parentId
          slugPath
        }
      }
    }
  }
`)

const RenameAssetNodeSlugMutation = graphql(`
  mutation RenameAssetNodeSlug($nodeId: UUID!, $newSlug: String!) {
    renameAssetNodeSlug(input: { pNodeId: $nodeId, pNewSlug: $newSlug }) {
      result {
        ... on AssetFolder {
          rowId
          slug
          slugPath
        }
        ... on AssetNode {
          rowId
          slug
          slugPath
        }
      }
    }
  }
`)

const DeleteAssetNodeMutation = graphql(`
  mutation DeleteAssetNode($nodeId: UUID!) {
    deleteAssetNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

const ResolveAssetPathQuery = graphql(`
  query ResolveAssetPath($urlPath: String!) {
    resolveAssetPath(pUrlPath: $urlPath) {
      ... on AssetFolder {
        rowId
        slug
        nodeType
      }
      ... on AssetNode {
        rowId
        slug
        nodeType
        assetId
      }
    }
  }
`)

async function seedReadyAsset(id: string): Promise<void> {
  await using owner = await openOwnerClient()
  await seedAssetRow(owner.client, {
    id,
    state: 'ready',
    storageKey: `test/${id}.png`,
    contentType: 'image/png',
    sizeBytes: 100,
  })
}

function errorCode(errors: unknown[] | undefined): string | undefined {
  const [first] = (errors ?? []) as { extensions?: { code?: string } }[]
  return first?.extensions?.code
}

describe('asset_tree GraphQL', () => {
  let authHeaders: Headers

  beforeAll(async () => {
    const user = await createTestUser('asset-tree@test.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers
  })

  test('creates folders and asset nodes, resolves paths', async () => {
    const folder = await runAuthenticatedGraphQLQuery(
      AddAssetNodeMutation,
      authHeaders,
      { slug: 'marketing', nodeType: 'folder', name: 'Marketing' },
    )
    expect(folder.errors).toBeUndefined()
    const folderId = folder.data?.addAssetNode?.result?.rowId

    const assetId = randomUUID()
    await seedReadyAsset(assetId)
    const node = await runAuthenticatedGraphQLQuery(
      AddAssetNodeMutation,
      authHeaders,
      {
        parentId: folderId,
        slug: 'hero.png',
        nodeType: 'asset',
        assetId,
        name: 'Hero',
      },
    )
    expect(node.errors).toBeUndefined()
    expect(node.data?.addAssetNode?.result).toMatchObject({
      slugPath: 'marketing/hero.png',
      nodeType: 'asset',
      assetId,
    })

    const resolved = await runAuthenticatedGraphQLQuery(
      ResolveAssetPathQuery,
      authHeaders,
      { urlPath: '/marketing/hero.png' },
    )
    expect(resolved.data?.resolveAssetPath).toMatchObject({
      slug: 'hero.png',
      assetId,
    })
  })

  test('refuses linking assets that are not ready', async () => {
    const assetId = randomUUID()
    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id: assetId,
      state: 'expired',
      storageKey: `test/${assetId}.png`,
      contentType: 'image/png',
    })

    const linked = await runAuthenticatedGraphQLQuery(
      AddAssetNodeMutation,
      authHeaders,
      { slug: 'zombie.png', nodeType: 'asset', assetId },
    )
    expect(errorCode(linked.errors)).toBe('ASSET_UPLOAD_STATE')
  })

  test('rejects placing nodes under a non-folder parent', async () => {
    const assetId = randomUUID()
    await seedReadyAsset(assetId)
    const leaf = await runAuthenticatedGraphQLQuery(
      AddAssetNodeMutation,
      authHeaders,
      { slug: 'leaf.png', nodeType: 'asset', assetId },
    )
    const leafId = leaf.data?.addAssetNode?.result?.rowId

    const nested = await runAuthenticatedGraphQLQuery(
      AddAssetNodeMutation,
      authHeaders,
      { parentId: leafId, slug: 'nested', nodeType: 'folder' },
    )
    expect(errorCode(nested.errors)).toBe('INVALID_TREE_PARENT')
  })

  test('rejects duplicate slugs among siblings', async () => {
    await runAuthenticatedGraphQLQuery(AddAssetNodeMutation, authHeaders, {
      slug: 'duplicates',
      nodeType: 'folder',
    })
    const second = await runAuthenticatedGraphQLQuery(
      AddAssetNodeMutation,
      authHeaders,
      { slug: 'duplicates', nodeType: 'folder' },
    )
    expect(errorCode(second.errors)).toBe('SLUG_CONFLICT')
  })

  test('move and rename cascade slug paths to descendants', async () => {
    const parentA = await runAuthenticatedGraphQLQuery(
      AddAssetNodeMutation,
      authHeaders,
      { slug: 'cascade-a', nodeType: 'folder' },
    )
    const parentB = await runAuthenticatedGraphQLQuery(
      AddAssetNodeMutation,
      authHeaders,
      { slug: 'cascade-b', nodeType: 'folder' },
    )
    const assetId = randomUUID()
    await seedReadyAsset(assetId)
    const child = await runAuthenticatedGraphQLQuery(
      AddAssetNodeMutation,
      authHeaders,
      {
        parentId: parentA.data?.addAssetNode?.result?.rowId,
        slug: 'moved.png',
        nodeType: 'asset',
        assetId,
      },
    )

    const moved = await runAuthenticatedGraphQLQuery(
      MoveAssetNodeMutation,
      authHeaders,
      {
        nodeId: child.data!.addAssetNode!.result!.rowId,
        newParentId: parentB.data?.addAssetNode?.result?.rowId,
      },
    )
    expect(moved.errors).toBeUndefined()
    expect(moved.data?.moveAssetNode?.result?.slugPath).toBe(
      'cascade-b/moved.png',
    )

    const renamed = await runAuthenticatedGraphQLQuery(
      RenameAssetNodeSlugMutation,
      authHeaders,
      {
        nodeId: moved.data!.moveAssetNode!.result!.rowId,
        newSlug: 'renamed.png',
      },
    )
    expect(renamed.data?.renameAssetNodeSlug?.result?.slugPath).toBe(
      'cascade-b/renamed.png',
    )
  })

  test('deleting the last node soft-deletes the asset; re-linking restores it', async () => {
    const assetId = randomUUID()
    await seedReadyAsset(assetId)
    const node = await runAuthenticatedGraphQLQuery(
      AddAssetNodeMutation,
      authHeaders,
      { slug: 'soft-delete.png', nodeType: 'asset', assetId },
    )

    const deleted = await runAuthenticatedGraphQLQuery(
      DeleteAssetNodeMutation,
      authHeaders,
      { nodeId: node.data!.addAssetNode!.result!.rowId },
    )
    expect(deleted.errors).toBeUndefined()

    await using owner = await openOwnerClient()
    const afterDelete = await owner.client.query<{
      deleted_at: string | null
    }>(`select deleted_at from app_public.asset where id = $1`, [assetId])
    expect(afterDelete.rows[0]?.deleted_at).not.toBeNull()

    const relinked = await runAuthenticatedGraphQLQuery(
      AddAssetNodeMutation,
      authHeaders,
      { slug: 'restored.png', nodeType: 'asset', assetId },
    )
    expect(relinked.errors).toBeUndefined()

    const afterRelink = await owner.client.query<{
      deleted_at: string | null
    }>(`select deleted_at from app_public.asset where id = $1`, [assetId])
    expect(afterRelink.rows[0]?.deleted_at).toBeNull()
  })

  test('asset permissions gate tree writes and reads', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client, 'asset-perm-user')
      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read content_write', true)`,
      )
      await expect(
        client.query(`select app_public.add_asset_node(null, 'forbidden')`),
      ).rejects.toMatchObject({ code: '42501' })
    })

    await withRootDb(async (client) => {
      await becomeUser(client, 'asset-perm-user')
      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read', true)`,
      )
      const { rows } = await client.query(
        `select count(*)::int as count from app_public.asset_tree`,
      )
      expect(rows[0]?.count).toBe(0)
    })
  })
})
