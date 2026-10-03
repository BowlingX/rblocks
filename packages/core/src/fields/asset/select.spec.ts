import { describe, expect, it } from 'vitest'

import type {
  AssetDelivery,
  AssetDeliveryRaw,
  AssetFieldValue,
} from './types.js'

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
  caption: null,
  customMetadata: { copyright: '© me' },
  transform: null,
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

  it('strips the echoed transform, which is a pairing key, not delivery data', () => {
    const out = makeAssetSelect()({ ...raw, transform: 'rot:90' }, null)
    expect(out).not.toHaveProperty('transform')
  })

  describe('per-placement keys', () => {
    const marker = (extra: Partial<AssetFieldValue> = {}): AssetFieldValue => ({
      $asset: true,
      id: 'a',
      kind: 'image',
      ...extra,
    })

    it('lets the value override the map, which overrides the asset alt text', () => {
      const select = makeAssetSelect(() => ({ alt: 'from map' }))
      expect((select(raw, marker()) as AssetDelivery).alt).toBe('from map')
      expect(
        (select(raw, marker({ alt: 'from value' })) as AssetDelivery).alt,
      ).toBe('from value')
    })

    // Clearing an override has to hand the asset's own alt text back, whether
    // the cleared value was stored as null or as a blank string.
    it('falls back to the asset alt text once an override is cleared', () => {
      for (const cleared of [null, '', '   ']) {
        const out = makeAssetSelect()(
          raw,
          marker({ alt: cleared }),
        ) as AssetDelivery
        expect(out.alt).toBe('A cat')
      }
    })

    it('still falls through to altText when the map returns null', () => {
      const out = makeAssetSelect(() => ({ alt: null }))(
        raw,
        marker(),
      ) as AssetDelivery
      expect(out.alt).toBe('A cat')
    })

    it('always populates priority, so a renderer never tests for undefined', () => {
      expect((makeAssetSelect()(raw, marker()) as AssetDelivery).priority).toBe(
        false,
      )
      expect(
        (makeAssetSelect()(raw, marker({ priority: true })) as AssetDelivery)
          .priority,
      ).toBe(true)
      // The schema refuses it there, so this only fires on hand-built values.
      expect(
        (
          makeAssetSelect()(
            { ...raw, kind: 'video' },
            marker({ kind: 'video', priority: true }),
          ) as AssetDelivery
        ).priority,
      ).toBe(false)
    })

    // next/image reserves the box from these, so leaving them intrinsic
    // letterboxes a cropped image and brings CLS back.
    it('reports the cropped and rotated output size, not the intrinsic one', () => {
      const cropped = makeAssetSelect()(
        raw,
        marker({ image: { crop: { x: 0, y: 0, width: 0.5, height: 1 } } }),
      ) as AssetDelivery
      expect([cropped.width, cropped.height]).toEqual([50, 50])

      const turned = makeAssetSelect()(
        raw,
        marker({ image: { rotate: 90 } }),
      ) as AssetDelivery
      expect([turned.width, turned.height]).toEqual([50, 100])

      const both = makeAssetSelect()(
        raw,
        marker({
          image: { crop: { x: 0, y: 0, width: 0.5, height: 1 }, rotate: 90 },
        }),
      ) as AssetDelivery
      expect([both.width, both.height]).toEqual([50, 50])
    })

    it('always populates focus, null until a placement sets one', () => {
      expect((makeAssetSelect()(raw, null) as AssetDelivery).focus).toBeNull()
      expect(
        (makeAssetSelect()(raw, marker()) as AssetDelivery).focus,
      ).toBeNull()
      expect(
        (
          makeAssetSelect()(
            raw,
            marker({ image: { focus: { x: 0.2, y: 0.7 } } }),
          ) as AssetDelivery
        ).focus,
      ).toEqual({ x: 0.2, y: 0.7 })
    })

    it('keeps the intrinsic size when nothing was edited', () => {
      const out = makeAssetSelect()(raw, marker()) as AssetDelivery
      expect([out.width, out.height]).toEqual([100, 50])
      expect(out.thumbhash).toBe('h')
    })

    // The hash encodes the uncropped source, so an edited image blurs up from
    // slightly the wrong framing, still a better first paint than none.
    it('keeps the placeholder for an edited image', () => {
      const out = makeAssetSelect()(
        raw,
        marker({ image: { rotate: 90 } }),
      ) as AssetDelivery
      expect(out.thumbhash).toBe('h')
    })

    it('pairs rows to values by index, holes and duplicates included', () => {
      const out = makeAssetSelect()(
        [raw, { ...raw, id: 'b' }, raw],
        [
          marker({ alt: 'first' }),
          marker({ id: 'b' }),
          marker({ alt: 'third', priority: true }),
        ],
      ) as AssetDelivery[]

      expect(out.map((row) => row.alt)).toEqual(['first', 'A cat', 'third'])
      expect(out.map((row) => row.priority)).toEqual([false, false, true])
    })
  })
})

describe('caption', () => {
  const select = makeAssetSelect(({ customMetadata }) => ({
    caption: customMetadata?.['copyright'] as string,
  }))
  const captionOf = (caption?: string | false | null) =>
    (
      select(raw, {
        $asset: true,
        id: 'a',
        kind: 'image',
        caption,
      }) as AssetDelivery
    ).caption

  it('inherits the mapped caption, replaces it with text and drops it when hidden', () => {
    expect(captionOf()).toBe('© me')
    expect(captionOf(null)).toBe('© me')
    expect(captionOf('On the roof')).toBe('On the roof')
    expect(captionOf(false)).toBeNull()
  })

  it('falls back to the asset caption below the mapped one', () => {
    const library = { ...raw, caption: 'Library caption' }
    const plain = makeAssetSelect()
    const placed = (caption?: string | false | null): AssetFieldValue => ({
      $asset: true,
      id: 'a',
      kind: 'image',
      caption,
    })
    const captionWith = (
      project: typeof plain,
      caption?: string | false | null,
    ) => (project(library, placed(caption)) as AssetDelivery).caption

    expect(captionWith(plain)).toBe('Library caption')
    expect(captionWith(select)).toBe('© me')
    expect(captionWith(plain, 'Placed')).toBe('Placed')
    expect(captionWith(plain, false)).toBeNull()
  })
})

describe('metadata overrides', () => {
  const value: AssetFieldValue = {
    $asset: true,
    id: 'a',
    kind: 'image',
    metadata: { copyright: '© them', removed: 'x' },
  }
  const seen = (keys: string[]) => {
    let source: unknown
    makeAssetSelect(
      ({ customMetadata }) => {
        source = customMetadata
        return {}
      },
      { keys },
    )(raw, value)
    return source
  }

  it('hands the map the overridden value of an overridable key only', () => {
    expect(seen(['copyright'])).toEqual({ copyright: '© them' })
    expect(seen([])).toEqual({ copyright: '© me' })
  })
})
