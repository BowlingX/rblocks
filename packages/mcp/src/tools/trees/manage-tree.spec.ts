import { beforeEach, expect, it } from 'vitest'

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
  DuplicateTemplateNodeMutation,
  EmptyAssetTrashMutation,
  EmptyDocumentTrashMutation,
  EmptySymbolTrashMutation,
  MoveDocumentNodeMutation,
  PurgeDeletedAssetNodeMutation,
  PurgeDeletedDocumentNodeMutation,
  RenameDocumentNodeMutation,
  ReslugDocumentNodeMutation,
  SymbolSubtreeQuery,
  TemplateSubtreeQuery,
  TreeTrashQuery,
  UpdateDocumentNodeMutation,
} from './operations.js'

let client = recordingClient()

function manageTree(args: ManageTreeInput) {
  return callTool((server) => registerManageTreeTool(server, client.gql), args)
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

const LAST_PAGE = { hasNextPage: false, endCursor: null }

function subtree(
  nodes: ReturnType<typeof node>[],
  pageInfo: { hasNextPage: boolean; endCursor: string | null } = LAST_PAGE,
) {
  return answer(DocumentSubtreeQuery, { subtree: { nodes, pageInfo } })
}

const assetSubtree = answer(AssetSubtreeQuery, {
  subtree: { nodes: [], pageInfo: LAST_PAGE },
})

const moved = answer(MoveDocumentNodeMutation, { moveTreeNodeRelative: null })
const renamed = answer(RenameDocumentNodeMutation, {
  renamed: { result: { rowId: 'target', name: 'Renamed' } },
})
const reslugged = answer(ReslugDocumentNodeMutation, {
  renameTreeNodeSlug: null,
})
const removed = answer(DeleteDocumentNodeMutation, { deleteTreeNode: null })

beforeEach(() => {
  client = recordingClient()
})

it('manage_tree list: reports folders, which no search returns', async () => {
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
  expect(result.content[0]?.text).not.toContain('orderIndex')
})

it('manage_tree move: appends into the destination when no sibling is named', async () => {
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

  expect(client.lastCall().variables).toEqual({
    nodeId: 'mover',
    targetId: 'folder',
    position: 'inside',
  })
})

it('manage_tree move: places the node before the named sibling', async () => {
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

  expect(client.lastCall().variables).toEqual({
    nodeId: 'mover',
    targetId: 'b',
    position: 'before',
  })
})

it("manage_tree move: lands in the named sibling's folder, and refuses one outside the destination", async () => {
  const rows = [
    node('folder', { typename: 'DocumentFolder', slugPath: null }),
    node('inside', { parentId: 'folder', orderIndex: 'a0' }),
    node('mover', { orderIndex: 'a0' }),
  ]
  client.queue(subtree(rows), moved, subtree(rows))

  await manageTree({
    tree: 'page',
    action: 'move',
    node: 'mover',
    after: 'inside',
  })
  expect(client.lastCall().variables).toEqual({
    nodeId: 'mover',
    targetId: 'inside',
    position: 'after',
  })

  const refused = await manageTree({
    tree: 'page',
    action: 'move',
    node: 'mover',
    parent: null,
    after: 'inside',
  })
  expect(refused.content[0]!.text).toContain('not in the destination folder')
})

it('manage_tree move: resolves a node by slug path as well as by row id', async () => {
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

it('manage_tree move: refuses to move a node into itself', async () => {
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

const tree = subtree([
  node('folder', { typename: 'DocumentFolder', slugPath: null }),
  node('child', { parentId: 'folder', slugPath: 'child' }),
  node('grandchild', { parentId: 'child', slugPath: 'child/deep' }),
  node('unrelated'),
])

it('manage_tree delete: reports the blast radius and changes nothing without confirm', async () => {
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

it('manage_tree delete: counts a subtree spread over several pages', async () => {
  client.queue(
    subtree([node('folder', { typename: 'DocumentFolder', slugPath: null })], {
      hasNextPage: true,
      endCursor: 'page-2',
    }),
    subtree([node('child', { parentId: 'folder' })]),
  )

  const result = await manageTree({
    tree: 'page',
    action: 'delete',
    node: 'folder',
  })

  expect(result.structuredContent).toMatchObject({ wouldDelete: 2 })
  expect(client.lastCall().variables).toMatchObject({ after: 'page-2' })
})

it('manage_tree delete: deletes once confirmed', async () => {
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

// document_tree_shape_check rejects a page folder that carries a slug.
it('manage_tree create_folder: creates a page folder without a slug', async () => {
  client.queue(
    answer(AddDocumentFolderMutation, {
      created: { result: { rowId: 'f1', name: 'Hotels', slug: null } },
    }),
  )

  const result = await manageTree({
    tree: 'page',
    action: 'create_folder',
    name: 'Hotels',
  })

  expect(client.operationNames()).toEqual(['McpAddDocumentFolder'])
  expect(client.lastCall().variables).toMatchObject({
    name: 'Hotels',
    slug: null,
  })
  expect(result.structuredContent).toMatchObject({ nodeId: 'f1' })
})

it('manage_tree create_folder: says why a page folder cannot take a slug', async () => {
  const result = await manageTree({
    tree: 'page',
    action: 'create_folder',
    name: 'Hotels',
    slug: 'hotels',
  })

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('carry no slug')
})

it('manage_tree create_folder: leaves the slug of other folders to the server when omitted', async () => {
  client.queue(
    answer(AddAssetFolderMutation, {
      created: {
        result: { rowId: 'f', name: 'Hotels', slug: 'hotels' },
      },
    }),
  )

  await manageTree({ tree: 'asset', action: 'create_folder', name: 'Hotels' })

  expect(client.lastCall().variables).toMatchObject({ slug: null })
})

const uuid = crypto.randomUUID()

it('manage_tree rename: renames a row id without reading the tree', async () => {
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

it('manage_tree rename: reports a row id that matched no node', async () => {
  client.queue(
    answer(RenameDocumentNodeMutation, { renamed: { result: null } }),
  )

  const result = await manageTree({
    tree: 'page',
    action: 'rename',
    node: uuid,
    name: 'Renamed',
  })

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain(`No node "${uuid}"`)
})

it('manage_tree rename: still resolves a slug path through the tree', async () => {
  client.queue(subtree([node('target', { slugPath: 'about/team' })]), renamed)

  await manageTree({
    tree: 'page',
    action: 'rename',
    node: 'about/team',
    name: 'Team',
  })

  expect(client.lastCall().variables['nodeId']).toBe('target')
})

it('manage_tree rename_slug: refuses a folder, which carries no slug', async () => {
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

it('manage_tree rename_slug: warns that the live URL only moves on publish', async () => {
  client.queue(subtree([node('p')]), reslugged)

  const result = await manageTree({
    tree: 'page',
    action: 'rename_slug',
    node: 'p',
    slug: 'renamed',
  })

  expect(result.structuredContent!['note']).toContain('published')
})

it('manage_tree homepage: turns a root page into the homepage with an empty slug', async () => {
  client.queue(subtree([node('p')]), reslugged)

  await manageTree({
    tree: 'page',
    action: 'rename_slug',
    node: 'p',
    slug: '',
  })

  expect(client.lastCall().variables).toMatchObject({ nodeId: 'p', slug: '' })
})

it('manage_tree homepage: refuses an empty slug outside the page tree', async () => {
  client.queue(
    answer(SymbolSubtreeQuery, { subtree: { nodes: [], pageInfo: LAST_PAGE } }),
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

it('manage_tree homepage: addresses the homepage as /', async () => {
  client.queue(
    subtree([node('home', { slugPath: '' })]),
    answer(UpdateDocumentNodeMutation, { updateTreeNode: null }),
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

it('manage_tree duplicate: places the copy directly after the original', async () => {
  client.queue(
    subtree([node('a', { orderIndex: 'a0' }), node('b', { orderIndex: 'a2' })]),
    answer(DuplicateDocumentNodeMutation, {
      duplicated: {
        result: { rowId: 'copy', slug: 'a-copy', slugPath: 'a-copy' },
      },
    }),
  )

  const result = await manageTree({
    tree: 'page',
    action: 'duplicate',
    node: 'a',
  })

  expect(client.lastCall().variables).toEqual({
    nodeId: 'a',
    orderIndex: 'a0',
  })
  expect(result.structuredContent).toMatchObject({
    nodeId: 'copy',
    sourceId: 'a',
    slugPath: 'a-copy',
  })
})

it('manage_tree duplicate: tells no template copy to publish', async () => {
  client.queue(
    answer(TemplateSubtreeQuery, {
      subtree: {
        nodes: [{ ...node('t'), __typename: 'Template', slugPath: 't' }],
        pageInfo: LAST_PAGE,
      },
    }),
    answer(DuplicateTemplateNodeMutation, {
      duplicated: {
        result: { rowId: 'copy', slug: 't-copy', slugPath: 't-copy' },
      },
    }),
  )

  const result = await manageTree({
    tree: 'template',
    action: 'duplicate',
    node: 't',
  })

  expect(result.structuredContent).toMatchObject({
    note: 'The copy carries the draft of the original.',
  })
})

it('manage_tree duplicate: refuses the asset tree', async () => {
  client.queue(assetSubtree)

  const result = await manageTree({
    tree: 'asset',
    action: 'duplicate',
    node: 'x',
  })

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('cannot be duplicated')
})

it('manage_tree validation: names the field an action is missing', async () => {
  client.queue(subtree([node('p')]))

  const result = await manageTree({ tree: 'page', action: 'rename' })

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('`node` is required')
})

function trashed(
  nodeId: string | null,
  overrides: Partial<{
    parentNodeId: string
    nodeType: string
    isLive: boolean
  }> = {},
) {
  return {
    nodeId,
    parentNodeId: overrides.parentNodeId ?? null,
    lastKnownName: nodeId,
    lastKnownSlugPath: `images/${nodeId}`,
    nodeType: overrides.nodeType ?? 'asset',
    isLive: overrides.isLive ?? false,
    deletedAt: '2026-06-01T10:00:00Z',
    deletedBy: 'user-1',
  }
}

const trashOf = (...nodes: ReturnType<typeof trashed>[]) =>
  answer(TreeTrashQuery, { trash: { nodes, pageInfo: LAST_PAGE } })

const assetTrash = trashOf(
  trashed('album', { nodeType: 'folder' }),
  trashed('hero.png', { parentNodeId: 'album' }),
  trashed('logo.svg'),
)

it('manage_tree trash: lists what was deleted from a tree', async () => {
  client.queue(assetTrash)

  const result = await manageTree({ tree: 'asset', action: 'trash' })

  expect(client.lastCall().variables).toMatchObject({ trees: ['asset'] })
  expect(result.structuredContent!['trashed']).toEqual([
    expect.objectContaining({ nodeId: 'album', isFolder: true }),
    expect.objectContaining({ nodeId: 'hero.png', parentId: 'album' }),
    expect.objectContaining({
      nodeId: 'logo.svg',
      slugPath: 'images/logo.svg',
    }),
  ])
})

it('manage_tree trash: files pages under the document trash', async () => {
  client.queue(
    answer(TreeTrashQuery, { trash: { nodes: [], pageInfo: LAST_PAGE } }),
  )

  await manageTree({ tree: 'page', action: 'trash' })

  expect(client.lastCall().variables).toMatchObject({ trees: ['document'] })
})

it('manage_tree purge: reports what a trashed folder takes with it and changes nothing without confirm', async () => {
  client.queue(assetTrash)

  const result = await manageTree({
    tree: 'asset',
    action: 'purge',
    node: 'album',
  })

  expect(result.structuredContent).toMatchObject({
    confirmed: false,
    nodeId: 'album',
    wouldDelete: 2,
    slugPaths: ['images/album', 'images/hero.png'],
  })
  expect(client.sent).toHaveLength(1)
})

it('manage_tree purge: ends on trash entries that name each other as parent', async () => {
  client.queue(
    trashOf(
      trashed('first', { nodeType: 'folder', parentNodeId: 'second' }),
      trashed('second', { nodeType: 'folder', parentNodeId: 'first' }),
    ),
  )

  const result = await manageTree({
    tree: 'asset',
    action: 'purge',
    node: 'first',
  })

  expect(result.structuredContent).toMatchObject({ nodeId: 'first' })
})

it('manage_tree purge: deletes a trash entry named by its path once confirmed', async () => {
  client.queue(
    assetTrash,
    answer(PurgeDeletedAssetNodeMutation, { purged: { result: 1 } }),
  )

  const result = await manageTree({
    tree: 'asset',
    action: 'purge',
    node: '/images/logo.svg',
    confirm: true,
  })

  expect(client.sent[1]!.variables).toEqual({ nodeId: 'logo.svg' })
  expect(client.sent).toHaveLength(2)
  expect(result.structuredContent).toMatchObject({
    confirmed: true,
    deleted: 1,
    itemsDeleted: 1,
    kept: [],
  })
})

it('manage_tree purge: refuses a node that is not in the trash', async () => {
  client.queue(assetTrash)

  const result = await manageTree({
    tree: 'asset',
    action: 'purge',
    node: 'missing',
    confirm: true,
  })

  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain('"action": "trash"')
  expect(client.sent).toHaveLength(1)
})

it('manage_tree empty_trash: reports the entries the server kept', async () => {
  client.queue(
    assetTrash,
    answer(EmptyAssetTrashMutation, { purged: { result: 1 } }),
    trashOf(
      trashed('album', { nodeType: 'folder' }),
      trashed('hero.png', { parentNodeId: 'album' }),
    ),
  )

  const result = await manageTree({
    tree: 'asset',
    action: 'empty_trash',
    confirm: true,
  })

  expect(result.structuredContent).toMatchObject({
    deleted: 1,
    itemsDeleted: 1,
    kept: [
      expect.objectContaining({ nodeId: 'album' }),
      expect.objectContaining({ nodeId: 'hero.png' }),
    ],
  })
})

it('manage_tree empty_trash: deletes the whole asset trash once confirmed', async () => {
  client.queue(assetTrash)
  const dryRun = await manageTree({ tree: 'asset', action: 'empty_trash' })
  expect(dryRun.structuredContent).toMatchObject({
    confirmed: false,
    nodeId: null,
    wouldDelete: 3,
  })

  client.queue(
    assetTrash,
    answer(EmptyAssetTrashMutation, { purged: { result: 2 } }),
    trashOf(),
  )
  const result = await manageTree({
    tree: 'asset',
    action: 'empty_trash',
    confirm: true,
  })

  expect(client.operationNames()).toContain('McpEmptyAssetTrash')
  expect(result.structuredContent).toMatchObject({
    confirmed: true,
    deleted: 3,
    itemsDeleted: 2,
  })
})

const pageTrash = trashOf(
  trashed('archive', { nodeType: 'folder' }),
  trashed('launch', {
    parentNodeId: 'archive',
    nodeType: 'page',
    isLive: true,
  }),
  trashed('draft', { nodeType: 'page' }),
  trashed(null, { nodeType: 'page' }),
)

it('manage_tree purge: deletes a trashed page for good', async () => {
  client.queue(
    pageTrash,
    answer(PurgeDeletedDocumentNodeMutation, { purged: { result: 1 } }),
  )

  const result = await manageTree({
    tree: 'page',
    action: 'purge',
    node: 'draft',
    confirm: true,
  })

  expect(client.sent[0]!.variables).toMatchObject({ trees: ['document'] })
  expect(client.sent[1]!.variables).toEqual({ nodeId: 'draft' })
  expect(result.structuredContent).toMatchObject({
    tree: 'page',
    deleted: 1,
    itemsDeleted: 1,
  })
})

it('manage_tree purge: refuses an entry that is still live', async () => {
  client.queue(pageTrash)

  const result = await manageTree({
    tree: 'page',
    action: 'purge',
    node: 'archive',
    confirm: true,
  })

  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain('images/launch')
  expect(client.sent).toHaveLength(1)
})

it('manage_tree empty_trash: counts documents without a node and leaves out what stays live', async () => {
  client.queue(pageTrash)

  const result = await manageTree({ tree: 'page', action: 'empty_trash' })

  expect(result.structuredContent).toMatchObject({
    confirmed: false,
    wouldDelete: 2,
    slugPaths: ['images/draft'],
    hint: expect.stringContaining('2 entries stay in the trash'),
  })
})

it('manage_tree empty_trash: empties the trash of the tree named only', async () => {
  client.queue(
    pageTrash,
    answer(EmptyDocumentTrashMutation, { purged: { result: 2 } }),
    trashOf(
      trashed('archive', { nodeType: 'folder' }),
      trashed('launch', {
        parentNodeId: 'archive',
        nodeType: 'page',
        isLive: true,
      }),
    ),
  )
  const pages = await manageTree({
    tree: 'page',
    action: 'empty_trash',
    confirm: true,
  })
  expect(pages.structuredContent).toMatchObject({
    deleted: 2,
    itemsDeleted: 2,
    kept: [
      expect.objectContaining({ nodeId: 'archive' }),
      expect.objectContaining({ nodeId: 'launch', isLive: true }),
    ],
  })

  client = recordingClient()
  client.queue(
    trashOf(trashed('badge', { nodeType: 'symbol' })),
    answer(EmptySymbolTrashMutation, { purged: { result: 1 } }),
    trashOf(),
  )
  await manageTree({ tree: 'symbol', action: 'empty_trash', confirm: true })

  expect(client.sent[0]!.variables).toMatchObject({ trees: ['symbol'] })
  expect(client.operationNames()).toEqual([
    'McpTreeTrash',
    'McpEmptySymbolTrash',
    'McpTreeTrash',
  ])
})
