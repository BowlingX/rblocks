import { describe, expect, it } from 'vitest'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { withoutTrashed, withUploaded } from './use-asset-picker-selection.js'

const item = (rowId: string) => ({ rowId }) as AssetGalleryItemFragment

const assetItem = (assetId: string) =>
  ({
    rowId: `node-${assetId}`,
    asset: { rowId: assetId },
  }) as unknown as AssetGalleryItemFragment

describe('withUploaded', () => {
  it('ticks an uploaded item', () => {
    expect(withUploaded([item('a')], item('b'))).toEqual([item('a'), item('b')])
  })

  it('keeps the selection when the item is already ticked', () => {
    const selected = [item('a')]
    expect(withUploaded(selected, item('a'))).toBe(selected)
  })

  it('keeps the selection at the cap', () => {
    const selected = [item('a')]
    expect(withUploaded(selected, item('b'), 1)).toBe(selected)
  })
})

describe('withoutTrashed', () => {
  it('drops the items whose asset was trashed', () => {
    const selected = [assetItem('a'), assetItem('b')]
    expect(withoutTrashed(selected, new Set(['a']))).toEqual([assetItem('b')])
  })

  it('keeps the selection when none of it was trashed', () => {
    const selected = [assetItem('a')]
    expect(withoutTrashed(selected, new Set(['b']))).toBe(selected)
  })
})
