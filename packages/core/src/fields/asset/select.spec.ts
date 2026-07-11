import { describe, expect, it } from 'vitest'

import type { AssetDelivery, AssetDeliveryRaw } from './types.js'

import { makeAssetSelect } from './select.js'

const raw: AssetDeliveryRaw = {
  id: 'a',
  kind: 'image',
  mimeType: 'image/png',
  width: 100,
  height: 50,
  thumbhash: 'h',
  src: '/api/assets/a/proxy?w=800',
  sources: [{ width: 800, url: '/api/assets/a/proxy?w=800' }],
  downloadUrl: '/api/assets/a/download',
  altText: 'A cat',
  customMetadata: { copyright: '© me' },
}

describe('makeAssetSelect', () => {
  it('projects alt from altText and strips raw fields by default', () => {
    const out = makeAssetSelect()(raw, null) as AssetDelivery
    expect(out.alt).toBe('A cat')
    expect(out.meta).toEqual({})
    expect(out.src).toBe(raw.src)
    expect(out).not.toHaveProperty('altText')
    expect(out).not.toHaveProperty('customMetadata')
  })

  it('applies the map to derive meta, falling back to altText for alt', () => {
    const select = makeAssetSelect((source) => ({
      meta: { copyright: source.customMetadata?.['copyright'] },
    }))
    const out = select(raw, null) as AssetDelivery<{ copyright?: unknown }>
    expect(out.meta).toEqual({ copyright: '© me' })
    expect(out.alt).toBe('A cat')
  })

  it('lets the map override alt', () => {
    const out = makeAssetSelect(() => ({ alt: 'override' }))(
      raw,
      null,
    ) as AssetDelivery
    expect(out.alt).toBe('override')
  })

  it('projects each element of an array', () => {
    const out = makeAssetSelect()([raw, raw], null) as AssetDelivery[]
    expect(out).toHaveLength(2)
    expect(out[0]?.alt).toBe('A cat')
  })

  it('passes through null/undefined', () => {
    expect(makeAssetSelect()(null, null)).toBeNull()
  })
})
