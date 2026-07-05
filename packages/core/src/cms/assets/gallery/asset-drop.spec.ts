import { describe, expect, it } from 'vitest'

import type { DropPosition, TreeDropEvent } from '#/ui/tree/tree-context.jsx'
import type { TreeDataSource, TreeNode } from '#/ui/tree/tree-data-source.js'

import { galleryCanDrop, resolveAssetDropParent } from './asset-drop.js'

const GALLERY_ROOT_ID = 'all-assets'

interface FixtureNode extends TreeNode {
  nodeType: string
}

const nodes: FixtureNode[] = [
  { id: GALLERY_ROOT_ID, parentId: null, hasChildren: false, nodeType: 'root' },
  { id: 'folder-a', parentId: null, hasChildren: true, nodeType: 'folder' },
  {
    id: 'folder-a-child',
    parentId: 'folder-a',
    hasChildren: false,
    nodeType: 'folder',
  },
  { id: 'folder-b', parentId: null, hasChildren: false, nodeType: 'folder' },
  {
    id: 'asset-x',
    parentId: 'folder-a',
    hasChildren: false,
    nodeType: 'asset',
  },
]

const byId = new Map(nodes.map((node) => [node.id, node]))

const dataSource: TreeDataSource<FixtureNode> = {
  getChildren: (parentId) =>
    nodes.filter((node) => node.parentId === parentId).map((node) => node.id),
  getParent: (nodeId) => byId.get(nodeId)?.parentId ?? null,
  getNode: (nodeId) => byId.get(nodeId) ?? null,
}

function moveEvent(targetId: string, position: DropPosition): TreeDropEvent {
  return { kind: 'move', draggedId: 'external-asset', targetId, position }
}

describe('resolveAssetDropParent', () => {
  it('resolves an inside drop to the target folder', () => {
    expect(
      resolveAssetDropParent(
        moveEvent('folder-a', 'inside'),
        dataSource,
        GALLERY_ROOT_ID,
      ),
    ).toBe('folder-a')
  })

  it.each(['before', 'after'] as const)(
    'resolves a %s drop to the parent of the target',
    (position) => {
      expect(
        resolveAssetDropParent(
          moveEvent('folder-a-child', position),
          dataSource,
          GALLERY_ROOT_ID,
        ),
      ).toBe('folder-a')
    },
  )

  it('resolves a sibling drop next to a top-level folder to the root', () => {
    expect(
      resolveAssetDropParent(
        moveEvent('folder-b', 'before'),
        dataSource,
        GALLERY_ROOT_ID,
      ),
    ).toBeNull()
  })

  it('translates the all-assets sentinel to the null root', () => {
    expect(
      resolveAssetDropParent(
        moveEvent(GALLERY_ROOT_ID, 'inside'),
        dataSource,
        GALLERY_ROOT_ID,
      ),
    ).toBeNull()
    expect(
      resolveAssetDropParent(
        moveEvent(GALLERY_ROOT_ID, 'after'),
        dataSource,
        GALLERY_ROOT_ID,
      ),
    ).toBeNull()
  })

  it('falls back to the root for unknown targets', () => {
    expect(
      resolveAssetDropParent(
        moveEvent('missing', 'before'),
        dataSource,
        GALLERY_ROOT_ID,
      ),
    ).toBeNull()
  })
})

describe('galleryCanDrop', () => {
  describe('external asset drags (dragged id unknown during hover)', () => {
    it('allows dropping inside folders and the root row', () => {
      expect(
        galleryCanDrop(byId.get('folder-a')!, 'inside', null, dataSource),
      ).toBe(true)
      expect(
        galleryCanDrop(byId.get(GALLERY_ROOT_ID)!, 'inside', null, dataSource),
      ).toBe(true)
    })

    it.each(['before', 'after'] as const)(
      'rejects %s positions',
      (position) => {
        expect(
          galleryCanDrop(byId.get('folder-a')!, position, null, dataSource),
        ).toBe(false)
      },
    )

    it('rejects dropping inside non-folder targets', () => {
      expect(
        galleryCanDrop(byId.get('asset-x')!, 'inside', null, dataSource),
      ).toBe(false)
    })
  })

  describe('internal folder drags', () => {
    it('allows dropping inside folders and the root row', () => {
      expect(
        galleryCanDrop(byId.get('folder-a')!, 'inside', 'folder-b', dataSource),
      ).toBe(true)
      expect(
        galleryCanDrop(
          byId.get(GALLERY_ROOT_ID)!,
          'inside',
          'folder-b',
          dataSource,
        ),
      ).toBe(true)
    })

    it('allows sibling positions when the effective parent is a folder or the root', () => {
      expect(
        galleryCanDrop(
          byId.get('folder-a-child')!,
          'before',
          'folder-b',
          dataSource,
        ),
      ).toBe(true)
      expect(
        galleryCanDrop(byId.get('folder-a')!, 'after', 'folder-b', dataSource),
      ).toBe(true)
    })

    it('rejects dropping inside non-folder targets', () => {
      expect(
        galleryCanDrop(byId.get('asset-x')!, 'inside', 'folder-b', dataSource),
      ).toBe(false)
    })

    it('rejects drags whose source is missing from the data source', () => {
      expect(
        galleryCanDrop(byId.get('folder-a')!, 'inside', 'missing', dataSource),
      ).toBe(false)
    })
  })
})
