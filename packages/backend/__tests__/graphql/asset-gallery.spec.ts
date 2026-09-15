import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { seedAssetRow } from '../helpers/storage.js'
import {
  createTestUser,
  loginTestUser,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  setup,
} from '../helpers/utils.js'

setup()

const GalleryAddAssetNodeMutation = graphql(`
  mutation GalleryAddAssetNode(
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
        rowId
      }
    }
  }
`)

const AssetFolderNodesQuery = graphql(`
  query AssetFolderNodes(
    $parentId: UUID
    $sort: AssetGallerySort
    $desc: Boolean
    $first: Int
    $after: Cursor
  ) {
    assetFolderNodes(
      pParentId: $parentId
      pSort: $sort
      pDesc: $desc
      first: $first
      after: $after
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        rowId
        slug
        name
      }
    }
  }
`)

const AssetSearchNodesQuery = graphql(`
  query AssetSearchNodes(
    $search: String
    $sort: AssetGallerySort
    $desc: Boolean
  ) {
    assetSearchNodes(pSearch: $search, pSort: $sort, pDesc: $desc) {
      totalCount
      nodes {
        rowId
        slug
        name
      }
    }
  }
`)

const AssetGalleryByCategoryQuery = graphql(`
  query AssetFolderNodesByCategory(
    $parentId: UUID
    $category: [AssetCategory]
    $mime: [String]
  ) {
    assetFolderNodes(pParentId: $parentId, pCategory: $category, pMime: $mime) {
      nodes {
        rowId
        slug
      }
    }
  }
`)

async function seedReadyAssetOfType(contentType: string): Promise<string> {
  const id = randomUUID()
  const ext = contentType === 'application/pdf' ? 'pdf' : 'png'
  await using owner = await openOwnerClient()
  await seedAssetRow(owner.client, {
    id,
    state: 'ready',
    storageKey: `test/${id}.${ext}`,
    contentType,
    sizeBytes: 100,
  })
  return id
}

async function seedReadyAssets(count: number): Promise<string[]> {
  const ids = Array.from({ length: count }, () => randomUUID())
  await using owner = await openOwnerClient()
  for (const id of ids) {
    // oxlint-disable-next-line no-await-in-loop
    await seedAssetRow(owner.client, {
      id,
      state: 'ready',
      storageKey: `test/${id}.png`,
      contentType: 'image/png',
      sizeBytes: 100,
    })
  }
  return ids
}

describe('asset gallery GraphQL', () => {
  let authHeaders: Headers

  beforeAll(async () => {
    const user = await createTestUser('asset-gallery@test.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers
  })

  async function createNode(variables: {
    parentId?: string | null
    slug: string
    nodeType: 'folder' | 'asset'
    assetId?: string
    orderIndex?: string
    name?: string
  }): Promise<string> {
    const result = await runAuthenticatedGraphQLQuery(
      GalleryAddAssetNodeMutation,
      authHeaders,
      variables,
    )
    expect(result.errors).toBeUndefined()
    return result.data!.addAssetNode!.result!.rowId
  }

  test('paginates sorted folder listings without dropping or repeating rows', async () => {
    const folderId = await createNode({
      slug: 'gallery-pages',
      nodeType: 'folder',
      name: 'Gallery Pages',
    })
    const names = ['name-a', 'name-b', 'name-c', 'name-d', 'name-e']
    const assetIds = await seedReadyAssets(names.length)
    const created: string[] = []
    for (const [index, name] of names.entries()) {
      // oxlint-disable-next-line no-await-in-loop
      const rowId = await createNode({
        parentId: folderId,
        slug: `${name}.png`,
        nodeType: 'asset',
        assetId: assetIds[index]!,
        orderIndex: `a${index}`,
        name,
      })
      created.push(rowId)
    }

    const fetchPage = async (after: string | null) => {
      const result = await runAuthenticatedGraphQLQuery(
        AssetFolderNodesQuery,
        authHeaders,
        { parentId: folderId, sort: 'name', desc: false, first: 2, after },
      )
      expect(result.errors).toBeUndefined()
      return result.data!.assetFolderNodes!
    }

    const pageOne = await fetchPage(null)
    expect(pageOne.totalCount).toBe(5)
    expect(pageOne.nodes).toHaveLength(2)
    expect(pageOne.pageInfo.hasNextPage).toBe(true)

    const pageTwo = await fetchPage(pageOne.pageInfo.endCursor ?? null)
    expect(pageTwo.nodes).toHaveLength(2)
    expect(pageTwo.pageInfo.hasNextPage).toBe(true)

    const pageThree = await fetchPage(pageTwo.pageInfo.endCursor ?? null)
    expect(pageThree.nodes).toHaveLength(1)
    expect(pageThree.pageInfo.hasNextPage).toBe(false)

    const rowIds = [...pageOne.nodes, ...pageTwo.nodes, ...pageThree.nodes].map(
      (node) => node!.rowId,
    )
    expect(new Set(rowIds).size).toBe(pageOne.totalCount)
    expect(rowIds).toEqual(created)

    const descending = await runAuthenticatedGraphQLQuery(
      AssetFolderNodesQuery,
      authHeaders,
      { parentId: folderId, sort: 'name', desc: true, first: 5 },
    )
    expect(
      descending.data!.assetFolderNodes!.nodes.map((node) => node!.rowId),
    ).toEqual([...created].reverse())

    const natural = await runAuthenticatedGraphQLQuery(
      AssetFolderNodesQuery,
      authHeaders,
      { parentId: folderId, sort: 'natural', desc: false, first: 5 },
    )
    expect(
      natural.data!.assetFolderNodes!.nodes.map((node) => node!.rowId),
    ).toEqual(created)

    const naturalDesc = await runAuthenticatedGraphQLQuery(
      AssetFolderNodesQuery,
      authHeaders,
      { parentId: folderId, sort: 'natural', desc: true, first: 5 },
    )
    expect(
      naturalDesc.data!.assetFolderNodes!.nodes.map((node) => node!.rowId),
    ).toEqual([...created].reverse())
  })

  test('search returns flat matches across folders', async () => {
    const folderOne = await createNode({
      slug: 'aurora-one',
      nodeType: 'folder',
    })
    const folderTwo = await createNode({
      slug: 'aurora-two',
      nodeType: 'folder',
    })
    const [dawnAsset, duskAsset] = await seedReadyAssets(2)
    const dawnNode = await createNode({
      parentId: folderOne,
      slug: 'aurora-dawn.png',
      nodeType: 'asset',
      assetId: dawnAsset!,
      name: 'Aurora Dawn',
    })
    const duskNode = await createNode({
      parentId: folderTwo,
      slug: 'aurora-dusk.png',
      nodeType: 'asset',
      assetId: duskAsset!,
      name: 'Aurora Dusk',
    })

    const result = await runAuthenticatedGraphQLQuery(
      AssetSearchNodesQuery,
      authHeaders,
      { search: 'aurora', sort: 'name', desc: false },
    )
    expect(result.errors).toBeUndefined()
    const connection = result.data!.assetSearchNodes!
    expect(connection.totalCount).toBe(2)
    expect(connection.nodes.map((node) => node!.rowId)).toEqual([
      dawnNode,
      duskNode,
    ])
  })

  test('category and mime filters restrict the listing server-side', async () => {
    const folderId = await createNode({
      slug: 'typed-folder',
      nodeType: 'folder',
    })
    const imageAsset = await seedReadyAssetOfType('image/png')
    const pdfAsset = await seedReadyAssetOfType('application/pdf')
    const imageNode = await createNode({
      parentId: folderId,
      slug: 'photo.png',
      nodeType: 'asset',
      assetId: imageAsset,
      name: 'Photo',
    })
    const pdfNode = await createNode({
      parentId: folderId,
      slug: 'doc.pdf',
      nodeType: 'asset',
      assetId: pdfAsset,
      name: 'Doc',
    })

    const byCategory = async (
      category: ('image' | 'video' | 'other')[] | null,
      mime: string[] | null = null,
    ) => {
      const result = await runAuthenticatedGraphQLQuery(
        AssetGalleryByCategoryQuery,
        authHeaders,
        { parentId: folderId, category, mime },
      )
      expect(result.errors).toBeUndefined()
      return result
        .data!.assetFolderNodes!.nodes.map((n) => n!.rowId)
        .toSorted()
    }

    expect(await byCategory(null)).toEqual([imageNode, pdfNode].toSorted())
    expect(await byCategory(['image'])).toEqual([imageNode])
    expect(await byCategory(['other'])).toEqual([pdfNode])
    expect(await byCategory(['image', 'other'])).toEqual(
      [imageNode, pdfNode].toSorted(),
    )
    expect(await byCategory(null, ['application/pdf'])).toEqual([pdfNode])
  })

  test('anonymous requests surface UNAUTHENTICATED', async () => {
    const result = await runAnonymousGraphQLQuery(AssetFolderNodesQuery)

    expect(Array.isArray(result.errors)).toBe(true)
    const [error] = (result.errors ?? []) as {
      extensions?: { code?: string }
    }[]
    expect(error?.extensions?.code).toBe('UNAUTHENTICATED')
  })
})
