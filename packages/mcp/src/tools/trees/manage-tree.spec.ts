import { beforeEach, describe, expect, it } from 'vitest'

import { ASSET_WRITE_SCOPE, CONTENT_WRITE_SCOPE } from '#scopes.js'
import { STAMPS } from '#tools/__fixtures__/stamps.js'
import {
  answer,
  callTool,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'

import type { ManageTreeInput } from './manage-tree.js'

import { registerManageTreeTool } from './manage-tree.js'
import {
  AddAssetFolderMutation,
  AddDocumentFolderMutation,
  AssetSubtreeQuery,
  DeleteDocumentNodeMutation,
  DocumentSubtreeQuery,
  DuplicateDocumentNodeMutation,
  MoveDocumentNodeMutation,
  RenameDocumentNodeMutation,
  ReslugDocumentNodeMutation,
  SymbolSubtreeQuery,
  UpdateDocumentNodeMutation,
} from './operations.js'

const SCOPES = [CONTENT_WRITE_SCOPE, ASSET_WRITE_SCOPE]

let client = recordingClient()

function manageTree(args: ManageTreeInput, scopes: readonly string[] = SCOPES) {
  return callTool(
    (server) => registerManageTreeTool(server, { gql: client.gql, scopes }),
    args,
  )
}

function node(
  rowId: string,
  overrides: Partial<{
    parentId: string | null
    orderIndex: string
    slugPath: string | null
    typename: 'PageNode' | 'DocumentFolder'
  }> = {},
) {
  return {
    __typename: overrides.typename ?? 'PageNode',
    rowId,
    name: rowId,
    slug: rowId,
    slugPath: overrides.slugPath === undefined ? rowId : overrides.slugPath,
    parentId: overrides.parentId ?? null,
    orderIndex: overrides.orderIndex ?? 'a0',
    icon: null,
    ...STAMPS,
  }
}

function subtree(nodes: ReturnType<typeof node>[]) {
  return answer(DocumentSubtreeQuery, { fetchSubtree: { nodes } })
}

const assetSubtree = answer(AssetSubtreeQuery, {
  fetchAssetSubtree: { nodes: [] },
})

const moved = answer(MoveDocumentNodeMutation, {})
const renamed = answer(RenameDocumentNodeMutation, {})
const reslugged = answer(ReslugDocumentNodeMutation, {})
const removed = answer(DeleteDocumentNodeMutation, {})

beforeEach(() => {
  client = recordingClient()
})

describe('manage_tree list', () => {
  it('reports folders, which no search returns', async () => {
    client.queue(
      subtree([
        node('folder', { typename: 'DocumentFolder', slugPath: null }),
        node('page', { parentId: 'folder' }),
      ]),
    )

    const result = await manageTree({ tree: 'page', action: 'list' })

    expect(result.structuredContent!['nodes']).toEqual([
      expect.objectContaining({ nodeId: 'folder', isFolder: true }),
      expect.objectContaining({ nodeId: 'page', isFolder: false }),
    ])
  })
})

describe('manage_tree move', () => {
  it('appends into the destination when no sibling is named', async () => {
    client.queue(
      subtree([
        node('folder', { typename: 'DocumentFolder', slugPath: null }),
        node('a', { parentId: 'folder', orderIndex: 'a0' }),
        node('b', { parentId: 'folder', orderIndex: 'a1' }),
        node('mover', { orderIndex: 'a0' }),
      ]),
      moved,
    )

    await manageTree({
      tree: 'page',
      action: 'move',
      node: 'mover',
      parent: 'folder',
    })

    expect(client.lastCall().variables).toMatchObject({
      nodeId: 'mover',
      parentId: 'folder',
      orderIndex: 'a2',
    })
  })

  it('places between the named sibling and its nearest neighbour', async () => {
    client.queue(
      subtree([
        node('a', { orderIndex: 'a0' }),
        node('b', { orderIndex: 'a2' }),
        node('mover', { orderIndex: 'a5' }),
      ]),
      moved,
    )

    await manageTree({
      tree: 'page',
      action: 'move',
      node: 'mover',
      before: 'b',
    })

    const key = String(client.lastCall().variables['orderIndex'])
    expect(key > 'a0').toBe(true)
    expect(key < 'a2').toBe(true)
  })

  it('resolves a node by slug path as well as by row id', async () => {
    client.queue(
      subtree([node('target', { slugPath: 'about/team' }), node('dest')]),
      moved,
    )

    await manageTree({
      tree: 'page',
      action: 'move',
      node: 'about/team',
      parent: null,
    })

    expect(client.lastCall().variables['nodeId']).toBe('target')
  })

  it('refuses to move a node into itself', async () => {
    client.queue(subtree([node('a')]))

    const result = await manageTree({
      tree: 'page',
      action: 'move',
      node: 'a',
      parent: 'a',
    })

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain('into itself')
  })
})

describe('manage_tree delete', () => {
  const tree = subtree([
    node('folder', { typename: 'DocumentFolder', slugPath: null }),
    node('child', { parentId: 'folder', slugPath: 'child' }),
    node('grandchild', { parentId: 'child', slugPath: 'child/deep' }),
    node('unrelated'),
  ])

  it('reports the blast radius and changes nothing without confirm', async () => {
    client.queue(tree)

    const result = await manageTree({
      tree: 'page',
      action: 'delete',
      node: 'folder',
    })

    expect(result.structuredContent).toMatchObject({
      confirmed: false,
      wouldDelete: 3,
      slugPaths: ['child', 'child/deep'],
    })
    expect(client.sent).toHaveLength(1)
  })

  it('deletes once confirmed', async () => {
    client.queue(tree, removed)

    const result = await manageTree({
      tree: 'page',
      action: 'delete',
      node: 'folder',
      confirm: true,
    })

    expect(result.structuredContent).toMatchObject({
      confirmed: true,
      deleted: 3,
    })
    expect(client.lastCall().query).toContain('McpDeleteDocumentNode')
  })
})

describe('manage_tree create_folder', () => {
  // document_tree_shape_check rejects a page folder that carries a slug.
  it('creates a page folder without a slug', async () => {
    client.queue(
      subtree([]),
      answer(AddDocumentFolderMutation, {
        addTreeNode: { result: { rowId: 'f1', name: 'Hotels', slug: null } },
      }),
    )

    const result = await manageTree({
      tree: 'page',
      action: 'create_folder',
      name: 'Hotels',
    })

    expect(client.lastCall().variables).toMatchObject({
      name: 'Hotels',
      slug: null,
    })
    expect(result.structuredContent).toMatchObject({ nodeId: 'f1' })
  })

  it('says why a page folder cannot take a slug', async () => {
    client.queue(subtree([]))

    const result = await manageTree({
      tree: 'page',
      action: 'create_folder',
      name: 'Hotels',
      slug: 'hotels',
    })

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain('carry no slug')
  })

  it('leaves the slug of other folders to the server when omitted', async () => {
    client.queue(
      assetSubtree,
      answer(AddAssetFolderMutation, {
        addAssetNode: {
          result: { rowId: 'f', name: 'Hotels', slug: 'hotels' },
        },
      }),
    )

    await manageTree({ tree: 'asset', action: 'create_folder', name: 'Hotels' })

    expect(client.lastCall().variables).toMatchObject({ slug: null })
  })
})

describe('manage_tree rename', () => {
  const uuid = crypto.randomUUID()

  it('renames a row id without reading the tree', async () => {
    client.queue(renamed)

    await manageTree({
      tree: 'page',
      action: 'rename',
      node: uuid,
      name: 'Renamed',
    })

    expect(client.operationNames()).toEqual(['McpRenameDocumentNode'])
    expect(client.lastCall().variables).toMatchObject({
      nodeId: uuid,
      name: 'Renamed',
    })
  })

  it('still resolves a slug path through the tree', async () => {
    client.queue(subtree([node('target', { slugPath: 'about/team' })]), renamed)

    await manageTree({
      tree: 'page',
      action: 'rename',
      node: 'about/team',
      name: 'Team',
    })

    expect(client.lastCall().variables['nodeId']).toBe('target')
  })
})

describe('manage_tree rename_slug', () => {
  it('refuses a folder, which carries no slug', async () => {
    client.queue(
      subtree([node('f', { typename: 'DocumentFolder', slugPath: null })]),
    )

    const result = await manageTree({
      tree: 'page',
      action: 'rename_slug',
      node: 'f',
      slug: 'x',
    })

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain('no slug')
  })

  it('warns that the live URL only moves on publish', async () => {
    client.queue(subtree([node('p')]), reslugged)

    const result = await manageTree({
      tree: 'page',
      action: 'rename_slug',
      node: 'p',
      slug: 'renamed',
    })

    expect(result.structuredContent!['note']).toContain('published')
  })
})

describe('manage_tree homepage', () => {
  it('turns a root page into the homepage with an empty slug', async () => {
    client.queue(subtree([node('p')]), reslugged)

    await manageTree({
      tree: 'page',
      action: 'rename_slug',
      node: 'p',
      slug: '',
    })

    expect(client.lastCall().variables).toMatchObject({ nodeId: 'p', slug: '' })
  })

  it('refuses an empty slug outside the page tree', async () => {
    client.queue(
      answer(SymbolSubtreeQuery, { fetchSymbolSubtree: { nodes: [] } }),
    )

    const result = await manageTree({
      tree: 'symbol',
      action: 'rename_slug',
      node: 's',
      slug: '',
    })

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain('homepage')
  })

  it('addresses the homepage as /', async () => {
    client.queue(
      subtree([node('home', { slugPath: '' })]),
      answer(UpdateDocumentNodeMutation, {}),
    )

    await manageTree({
      tree: 'page',
      action: 'set_icon',
      node: '/',
      icon: 'home',
    })

    expect(client.lastCall().variables).toEqual({
      nodeId: 'home',
      icon: 'home',
    })
  })
})

describe('manage_tree duplicate', () => {
  it('places the copy directly after the original', async () => {
    client.queue(
      subtree([
        node('a', { orderIndex: 'a0' }),
        node('b', { orderIndex: 'a2' }),
      ]),
      answer(DuplicateDocumentNodeMutation, {
        duplicateTreeNode: {
          result: { rowId: 'copy', slug: 'a-copy', slugPath: 'a-copy' },
        },
      }),
    )

    const result = await manageTree({
      tree: 'page',
      action: 'duplicate',
      node: 'a',
    })

    const key = String(client.lastCall().variables['orderIndex'])
    expect(key > 'a0' && key < 'a2').toBe(true)
    expect(result.structuredContent).toMatchObject({
      nodeId: 'copy',
      sourceId: 'a',
      slugPath: 'a-copy',
    })
  })

  it('refuses the asset tree', async () => {
    client.queue(assetSubtree)

    const result = await manageTree({
      tree: 'asset',
      action: 'duplicate',
      node: 'x',
    })

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain('cannot be duplicated')
  })
})

describe('manage_tree validation', () => {
  it('names the field an action is missing', async () => {
    client.queue(subtree([node('p')]))

    const result = await manageTree({ tree: 'page', action: 'rename' })

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain('`node` is required')
  })

  it('names the scope a write is missing, without touching the tree', async () => {
    const result = await manageTree(
      { tree: 'asset', action: 'rename', node: 'a', name: 'x' },
      [CONTENT_WRITE_SCOPE],
    )

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain(ASSET_WRITE_SCOPE)
    expect(client.sent).toHaveLength(0)
  })

  it('still lists a tree the token cannot write', async () => {
    client.queue(assetSubtree)

    const result = await manageTree({ tree: 'asset', action: 'list' }, [])

    expect(result.isError).toBeUndefined()
  })
})
