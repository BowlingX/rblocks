import { describe, expect, it } from 'vitest'

import type { AssetFieldValue } from './types.js'

import {
  assetMarker,
  carryAssetEdits,
  isAssetValue,
  markerVariantKey,
  placementEditChain,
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
  it('stores the reference only', () => {
    expect(assetMarker('a', 'video')).toEqual({
      $asset: true,
      id: 'a',
      kind: 'video',
    })
  })
})

describe('carryAssetEdits', () => {
  const edited: AssetFieldValue = {
    $asset: true,
    id: 'a',
    kind: 'image',
    alt: 'A hero',
    caption: 'On the roof',
    priority: true,
    image: { rotate: 90 },
    watermark: true,
    watermarkPosition: 'se',
    metadata: { copyright: 'Someone else' },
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
      watermark: true,
      watermarkPosition: 'se',
    })
  })

  it('carries only the slot keys when the asset changed', () => {
    const next = carryAssetEdits(assetMarker('b', 'image'), edited)
    expect(next.priority).toBe(true)
    expect(next).not.toHaveProperty('alt')
    expect(next).not.toHaveProperty('image')
    expect(next).not.toHaveProperty('caption')
    expect(next).not.toHaveProperty('watermark')
    expect(next).not.toHaveProperty('watermarkPosition')
    expect(next).not.toHaveProperty('metadata')
  })
})

describe('placementEditChain', () => {
  const placed: AssetFieldValue = {
    ...assetMarker('a', 'image'),
    image: { rotate: 90 },
    watermarkPosition: 'se',
    metadata: { copyright: 'Jane Doe' },
  }

  it('emits the watermark position, never the metadata overrides', () => {
    expect(placementEditChain(placed)).toBe('rot:90/wmp:se')
  })

  it.each([
    [{ watermark: false }, 'rot:90/wmp:off'],
    [{ watermark: true }, 'rot:90/wmp:on:se'],
    [{ watermark: true, watermarkPosition: null }, 'rot:90/wmp:on'],
    [{ watermark: null, watermarkPosition: null }, 'rot:90'],
  ])('emits the watermark override %j as %s', (override, chain) => {
    expect(placementEditChain({ ...placed, ...override })).toBe(chain)
  })

  it('carries nothing for a kind without renditions', () => {
    expect(placementEditChain({ ...placed, kind: 'video' })).toBe('')
  })

  it('keys a caption-only difference as the same variant', () => {
    expect(markerVariantKey({ ...placed, caption: 'Other' })).toBe(
      markerVariantKey(placed),
    )
    expect(markerVariantKey({ ...placed, watermarkPosition: 'nw' })).not.toBe(
      markerVariantKey(placed),
    )
    expect(markerVariantKey({ ...placed, watermark: false })).not.toBe(
      markerVariantKey(placed),
    )
  })
})
