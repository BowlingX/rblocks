import { describe, expect, it } from 'vitest'

import type { FieldsOf } from './metadata'

import { documentMetaToMetadata } from './metadata'

const context = (fallbackTitle?: string) => ({ slug: '/page', fallbackTitle })

function pageFields(
  overrides: Partial<FieldsOf<'page'>> = {},
): FieldsOf<'page'> {
  return {
    title: '',
    description: '',
    ogImageUrl: null,
    noIndex: false,
    ...overrides,
  }
}

function ogImage(src: string): FieldsOf<'page'>['ogImageUrl'] {
  return {
    input: { $asset: true, id: 'og-asset', kind: 'image' },
    status: 'resolved',
    error: null,
    data: {
      id: 'og-asset',
      kind: 'image',
      mimeType: 'image/png',
      width: 1200,
      height: 630,
      thumbhash: null,
      alt: null,
      src,
      sources: [],
      downloadUrl: null,
      priority: false,
      focus: null,
      meta: {},
    },
  }
}

describe('documentMetaToMetadata', () => {
  it('returns empty metadata when no document meta resolves', () => {
    const noMeta = undefined
    expect(documentMetaToMetadata(noMeta, context())).toEqual({})
  })

  it('uses the SEO title when set, otherwise falls back to the document name', () => {
    const withTitle = documentMetaToMetadata(
      { type: 'page', fields: pageFields({ title: 'Custom SEO Title' }) },
      context('Document Name'),
    )
    expect(withTitle.title).toBe('Custom SEO Title')

    const withFallback = documentMetaToMetadata(
      { type: 'page', fields: pageFields() },
      context('Document Name'),
    )
    expect(withFallback.title).toBe('Document Name')
  })

  it('maps description to description and og:description, adding og:image when the asset resolves', () => {
    const result = documentMetaToMetadata(
      {
        type: 'page',
        fields: pageFields({
          description: 'A page',
          ogImageUrl: ogImage('https://example.com/og.png'),
        }),
      },
      context(),
    )

    expect(result.description).toBe('A page')
    expect(result.openGraph?.description).toBe('A page')
    expect(result.openGraph?.images).toEqual([
      { url: 'https://example.com/og.png' },
    ])
  })

  it('emits robots noindex when noIndex is set', () => {
    const result = documentMetaToMetadata(
      { type: 'page', fields: pageFields({ noIndex: true }) },
      context(),
    )

    expect(result.robots).toEqual({ index: false, follow: false })
  })

  it('omits openGraph and robots when the page has no metadata', () => {
    expect(
      documentMetaToMetadata({ type: 'page', fields: pageFields() }, context()),
    ).toEqual({})
  })
})
