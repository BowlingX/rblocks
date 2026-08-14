import { describe, expect, it } from 'vitest'

import type { AssetFieldValue } from './types.js'

import {
  assetMarker,
  carryAssetEdits,
  collectAssetIds,
  isAssetValue,
} from './helpers.js'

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

describe('carryAssetEdits', () => {
  const edited: AssetFieldValue = {
    $asset: true,
    id: 'a',
    kind: 'image',
    alt: 'A hero',
    priority: true,
    image: { rotate: 90 },
  }

  it('is the identity with nothing to carry from', () => {
    const next = assetMarker('a', 'image')
    expect(carryAssetEdits(next, null)).toBe(next)
    expect(carryAssetEdits(next, assetMarker('a', 'image'))).toBe(next)
  })

  // Re-picking the same asset keeps the framing; swapping it cannot, because
  // the crop describes that photo, but the slot is still above the fold.
  it('carries every authored key when the asset is unchanged', () => {
    const next = carryAssetEdits(assetMarker('a', 'image'), edited)
    expect(next).toMatchObject({
      alt: 'A hero',
      priority: true,
      image: { rotate: 90 },
    })
  })

  it('carries only the slot keys when the asset changed', () => {
    const next = carryAssetEdits(assetMarker('b', 'image'), edited)
    expect(next.priority).toBe(true)
    expect(next).not.toHaveProperty('alt')
    expect(next).not.toHaveProperty('image')
  })
})
