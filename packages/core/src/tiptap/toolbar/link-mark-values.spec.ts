import { describe, expect, it } from 'vitest'

import { readLinkMarkAttrs } from '#tiptap/extensions'

import type { LinkFormValues } from './link-mark-values.js'

import { fromLinkAttrs, previewHref, toLinkAttrs } from './link-mark-values.js'

const ASSET_ID = crypto.randomUUID()

const documentRef = {
  $link: true as const,
  id: crypto.randomUUID(),
  slugPath: 'a/b',
}
const assetRef = { $asset: true as const, id: ASSET_ID, kind: 'image' as const }

const options = { target: '_self' as const }

const roundTrip = (values: LinkFormValues, assetsEnabled = true) =>
  fromLinkAttrs(readLinkMarkAttrs(toLinkAttrs(values) ?? {}), { assetsEnabled })

describe('toLinkAttrs', () => {
  it('maps each destination onto its own attrs', () => {
    expect(
      toLinkAttrs({ destination: { kind: 'document', documentRef }, options }),
    ).toMatchObject({ kind: 'document', document: documentRef })
    expect(
      toLinkAttrs({
        destination: { kind: 'external', url: 'https://example.com' },
        options,
      }),
    ).toMatchObject({ kind: 'external', href: 'https://example.com' })
    expect(
      toLinkAttrs({
        destination: { kind: 'asset', assetRef, download: true },
        options,
      }),
    ).toMatchObject({ kind: 'asset', asset: assetRef, download: true })
  })

  it('carries the options across every destination', () => {
    expect(
      toLinkAttrs({
        destination: { kind: 'external', url: '/a' },
        options: { target: '_blank', query: 'x=1', anchor: 'top' },
      }),
    ).toMatchObject({ target: '_blank', query: 'x=1', anchor: 'top' })
  })

  it('refuses a destination whose reference is still empty', () => {
    expect(
      toLinkAttrs({
        destination: { kind: 'document', documentRef: null },
        options,
      }),
    ).toBeNull()
    expect(
      toLinkAttrs({ destination: { kind: 'asset', assetRef: null }, options }),
    ).toBeNull()
  })

  it('keeps only the narrow asset slice, not the delivery snapshot', () => {
    const attrs = toLinkAttrs({
      destination: {
        kind: 'asset',
        assetRef: { ...assetRef, width: 800, height: 600, thumbhash: 'x' },
      },
      options,
    })
    expect(attrs).toMatchObject({ asset: assetRef })
    expect(attrs?.kind === 'asset' && attrs.asset).not.toHaveProperty('width')
  })
})

describe('fromLinkAttrs', () => {
  it('round-trips every destination', () => {
    for (const destination of [
      { kind: 'document' as const, documentRef },
      { kind: 'external' as const, url: 'https://example.com' },
      { kind: 'asset' as const, assetRef, download: true },
    ]) {
      expect(roundTrip({ destination, options }).destination).toMatchObject(
        destination,
      )
    }
  })

  it('falls back to external when the field no longer enables assets', () => {
    const values = roundTrip(
      { destination: { kind: 'asset', assetRef }, options },
      false,
    )
    expect(values.destination).toEqual({ kind: 'external', url: '' })
  })

  it('reads a bare autolinked mark as an external destination', () => {
    const values = fromLinkAttrs(
      readLinkMarkAttrs({ href: 'https://example.com' }),
      { assetsEnabled: true },
    )
    expect(values).toEqual({
      destination: { kind: 'external', url: 'https://example.com' },
      options: { target: '_self' },
    })
  })
})

describe('previewHref', () => {
  it('resolves each destination, query and anchor included', () => {
    expect(
      previewHref({
        destination: { kind: 'document', documentRef },
        options: { target: '_self', query: 'x=1', anchor: 'top' },
      }),
    ).toBe('/a/b?x=1#top')
    expect(
      previewHref({
        destination: { kind: 'external', url: 'https://example.com' },
        options,
      }),
    ).toBe('https://example.com')
    expect(
      previewHref({ destination: { kind: 'asset', assetRef }, options }),
    ).toContain(ASSET_ID)
  })

  it('is null while the destination is still empty', () => {
    expect(
      previewHref({
        destination: { kind: 'document', documentRef: null },
        options,
      }),
    ).toBeNull()
  })
})
