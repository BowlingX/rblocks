import { describe, expect, it } from 'vitest'

import type { DropPosition, TreeDropEvent } from '#/ui/tree/tree-context.jsx'
import type { TreeDataSource } from '#/ui/tree/tree-data-source.js'

import { GALLERY_ROOT_ID } from '../gallery-state.js'
import {
  type GalleryTreeNode,
  resolveGalleryDrop,
} from './use-asset-gallery-tree.js'

function makeNode(
  id: string,
  parentId: string | null,
  nodeType: GalleryTreeNode['nodeType'],
): GalleryTreeNode {
  return {
    id,
    parentId,
    hasChildren: false,
    slug: id,
    slugPath: id,
    orderIndex: 'a0',
    sortPath: 'a0',
    name: id,
    assetId: null,
    nodeType,
  }
}

const nodes: GalleryTreeNode[] = [
  makeNode(GALLERY_ROOT_ID, null, 'root'),
  makeNode('folder-a', null, 'folder'),
  makeNode('folder-a-child', 'folder-a', 'folder'),
  makeNode('folder-b', null, 'folder'),
]

const byId = new Map(nodes.map((node) => [node.id, node]))

const dataSource: TreeDataSource<GalleryTreeNode> = {
  getChildren: (parentId) =>
    nodes.filter((node) => node.parentId === parentId).map((node) => node.id),
  getParent: (nodeId) => byId.get(nodeId)?.parentId ?? null,
  getNode: (nodeId) => byId.get(nodeId) ?? null,
}

function moveEvent(
  draggedId: string,
  targetId: string,
  position: DropPosition,
): TreeDropEvent {
  return { kind: 'move', draggedId, targetId, position }
}

describe('resolveGalleryDrop', () => {
  it('ignores create drops', () => {
    expect(
      resolveGalleryDrop(
        {
          kind: 'create',
          componentType: 'hero',
          targetId: 'folder-a',
          position: 'inside',
        },
        dataSource,
      ),
    ).toEqual({ kind: 'none' })
  })

  it('delegates internal folder moves to the tree engine', () => {
    const event = moveEvent('folder-b', 'folder-a', 'inside')
    expect(resolveGalleryDrop(event, dataSource)).toEqual({
      kind: 'moveFolder',
      event,
    })
  })

  it.each(['inside', 'before', 'after'] as const)(
    'translates a folder %s drop on the all-assets row into a move to the null root',
    (position) => {
      expect(
        resolveGalleryDrop(
          moveEvent('folder-a-child', GALLERY_ROOT_ID, position),
          dataSource,
        ),
      ).toEqual({ kind: 'moveFolderToRoot', folderId: 'folder-a-child' })
    },
  )

  it('ignores moves whose dragged node is the all-assets row', () => {
    expect(
      resolveGalleryDrop(
        moveEvent(GALLERY_ROOT_ID, 'folder-a', 'inside'),
        dataSource,
      ),
    ).toEqual({ kind: 'none' })
  })

  it('routes unknown dragged ids to the external asset drop handler', () => {
    expect(
      resolveGalleryDrop(
        moveEvent('asset-node-1', 'folder-a', 'inside'),
        dataSource,
      ),
    ).toEqual({
      kind: 'dropAsset',
      nodeRowId: 'asset-node-1',
      parentId: 'folder-a',
    })
  })

  it('resolves an asset drop on the all-assets row to the null root', () => {
    expect(
      resolveGalleryDrop(
        moveEvent('asset-node-1', GALLERY_ROOT_ID, 'inside'),
        dataSource,
      ),
    ).toEqual({
      kind: 'dropAsset',
      nodeRowId: 'asset-node-1',
      parentId: null,
    })
  })

  it('resolves an asset sibling drop to the parent of the target folder', () => {
    expect(
      resolveGalleryDrop(
        moveEvent('asset-node-1', 'folder-a-child', 'before'),
        dataSource,
      ),
    ).toEqual({
      kind: 'dropAsset',
      nodeRowId: 'asset-node-1',
      parentId: 'folder-a',
    })
  })
})
