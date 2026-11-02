import { describe, expect, it } from 'vitest'

import {
  linkMarkValueOf,
  readLinkMarkAttrs,
} from '#tiptap/extensions/link-mark.js'

import type { LinkFormValues } from './link-mark-values.js'

import {
  EMPTY_LINK_FORM_VALUES,
  fromLinkValue,
  previewHref,
  toLinkAttrs,
} from './link-mark-values.js'

const ASSET_ID = crypto.randomUUID()

const documentRef = {
  $link: true as const,
  id: crypto.randomUUID(),
  slugPath: 'a/b',
}
const assetRef = { $asset: true as const, id: ASSET_ID, kind: 'image' as const }

const options = { target: '_self' as const }

const fromRawAttrs = (raw: Record<string, unknown>, assetsEnabled = true) =>
  fromLinkValue(linkMarkValueOf(readLinkMarkAttrs(raw)), { assetsEnabled })

const roundTrip = (values: LinkFormValues, assetsEnabled = true) =>
  fromRawAttrs(toLinkAttrs(values) ?? {}, assetsEnabled)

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

  it('keeps only the narrow asset slice, not the placement keys', () => {
    const attrs = toLinkAttrs({
      destination: {
        kind: 'asset',
        assetRef: { ...assetRef, alt: 'A hero', priority: true },
      },
      options,
    })
    expect(attrs).toMatchObject({ asset: assetRef })
    expect(attrs?.kind === 'asset' && attrs.asset).not.toHaveProperty('alt')
  })
})

describe('fromLinkValue', () => {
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
    expect(fromRawAttrs({ href: 'https://example.com' })).toEqual({
      destination: { kind: 'external', url: 'https://example.com' },
      options: { target: '_self' },
    })
  })

  it('opens empty where there is no link or its reference is gone', () => {
    expect(fromRawAttrs({})).toEqual(EMPTY_LINK_FORM_VALUES)
    expect(fromRawAttrs({ kind: 'document', target: '_blank' })).toEqual(
      EMPTY_LINK_FORM_VALUES,
    )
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
