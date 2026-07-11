import { describe, expect, it } from 'vitest'

import { assetMarker, collectAssetIds, isAssetValue } from './helpers.js'

describe('isAssetValue', () => {
  it('accepts a marker', () => {
    expect(isAssetValue({ $asset: true, id: 'a', kind: 'image' })).toBe(true)
  })

  it('rejects non-markers', () => {
    expect(isAssetValue(null)).toBe(false)
    expect(isAssetValue({ id: 'a' })).toBe(false)
    expect(isAssetValue({ $asset: true })).toBe(false)
    expect(isAssetValue({ $asset: false, id: 'a' })).toBe(false)
  })
})

describe('assetMarker', () => {
  it('captures the layout snapshot', () => {
    expect(
      assetMarker('a', 'image', { width: 10, height: 20, thumbhash: 'h' }),
    ).toEqual({
      $asset: true,
      id: 'a',
      kind: 'image',
      width: 10,
      height: 20,
      thumbhash: 'h',
    })
  })

  it('defaults the snapshot to null', () => {
    expect(assetMarker('a', 'video')).toEqual({
      $asset: true,
      id: 'a',
      kind: 'video',
      width: null,
      height: null,
      thumbhash: null,
    })
  })
})

describe('collectAssetIds', () => {
  it('reads a single marker', () => {
    expect(collectAssetIds({ $asset: true, id: 'a', kind: 'image' })).toEqual([
      'a',
    ])
  })

  it('reads a marker array', () => {
    expect(
      collectAssetIds([
        { $asset: true, id: 'a', kind: 'image' },
        { $asset: true, id: 'b', kind: 'video' },
      ]),
    ).toEqual(['a', 'b'])
  })

  it('returns empty for null', () => {
    expect(collectAssetIds(null)).toEqual([])
  })
})
