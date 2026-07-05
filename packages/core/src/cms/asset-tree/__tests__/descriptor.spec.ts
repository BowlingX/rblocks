import { describe, expect, it } from 'vitest'

import type {
  AssetTreeChangedSubscription,
  AssetTreeRowFragment as AssetTreeRow,
} from '#gql/graphql.js'

import { makeFragmentData } from '#gql/fragment-masking.js'

import { createAssetTreeDataSource } from '../data-source.js'
import { assetTreeDescriptor } from '../descriptor.js'
import { AssetTreeRowFragment } from '../operations.js'

type ChangedRow = NonNullable<
  NonNullable<AssetTreeChangedSubscription['assetTreeChanged']>['row']
>

function folderRow(id: string, parentId: string | null = null): AssetTreeRow {
  return {
    __typename: 'AssetFolder',
    rowId: id,
    parentId,
    slug: id,
    slugPath: id,
    orderIndex: 'a0',
    sortPath: `a0:${id}`,
    name: id,
    nodeType: 'folder',
  }
}

function assetRow(id: string, parentId: string | null = null): AssetTreeRow {
  return {
    __typename: 'AssetNode',
    rowId: id,
    parentId,
    slug: id,
    slugPath: id,
    orderIndex: 'a1',
    sortPath: `a1:${id}`,
    name: id,
    nodeType: 'asset',
    assetId: `asset-${id}`,
  }
}

function changeEvent(
  event: string,
  id: string,
  row: AssetTreeRow | null,
): AssetTreeChangedSubscription {
  return {
    assetTreeChanged: {
      __typename: 'AssetTreeChangedPayload',
      event,
      id,
      row: row
        ? (makeFragmentData(row, AssetTreeRowFragment) as ChangedRow)
        : null,
    },
  }
}

describe('assetTreeDescriptor.readChange', () => {
  it('drops create events for asset rows', () => {
    expect(
      assetTreeDescriptor.readChange(
        changeEvent('create', 'n1', assetRow('n1')),
      ),
    ).toBeNull()
  })

  it('drops update events for asset rows', () => {
    expect(
      assetTreeDescriptor.readChange(
        changeEvent('update', 'n1', assetRow('n1')),
      ),
    ).toBeNull()
  })

  it('passes create and update events for folder rows through', () => {
    const row = folderRow('f1')
    expect(
      assetTreeDescriptor.readChange(changeEvent('create', 'f1', row)),
    ).toEqual({ event: 'create', id: 'f1', row })
    expect(
      assetTreeDescriptor.readChange(changeEvent('update', 'f1', row)),
    ).toEqual({ event: 'update', id: 'f1', row })
  })

  it('passes delete events through with a null row', () => {
    expect(
      assetTreeDescriptor.readChange(changeEvent('delete', 'n1', null)),
    ).toEqual({ event: 'delete', id: 'n1', row: null })
  })

  it('nulls the row on delete events even when one is attached', () => {
    expect(
      assetTreeDescriptor.readChange(
        changeEvent('delete', 'n1', assetRow('n1')),
      ),
    ).toEqual({ event: 'delete', id: 'n1', row: null })
  })

  it('returns null without a change payload', () => {
    expect(assetTreeDescriptor.readChange(null)).toBeNull()
    expect(
      assetTreeDescriptor.readChange({ assetTreeChanged: null }),
    ).toBeNull()
  })
})

describe('createAssetTreeDataSource', () => {
  it('filters asset rows out of the folder tree', () => {
    const source = createAssetTreeDataSource([
      folderRow('a'),
      assetRow('b', 'a'),
      folderRow('c', 'a'),
    ])
    expect(source.getChildren('root')).toEqual(['a'])
    expect(source.getChildren('a')).toEqual(['c'])
    expect(source.getNode('b')).toBeNull()
  })

  it('maps folder rows to tree nodes', () => {
    const source = createAssetTreeDataSource([
      folderRow('a'),
      folderRow('b', 'a'),
    ])
    expect(source.getNode('a')).toMatchObject({
      id: 'a',
      parentId: null,
      hasChildren: true,
      name: 'a',
      nodeType: 'folder',
      assetId: null,
    })
    expect(source.getParent('b')).toBe('a')
  })
})
