import { describe, expect, it } from 'vitest'

import { documentMetaToMetadata } from './metadata'

describe('documentMetaToMetadata', () => {
  it('returns empty metadata when no document meta resolves', () => {
    const noMeta = undefined
    expect(documentMetaToMetadata(noMeta)).toEqual({})
  })

  describe('title', () => {
    it('uses the SEO title field when set', () => {
      const result = documentMetaToMetadata(
        {
          type: 'page',
          fields: {
            title: 'Custom SEO Title',
            description: '',
            ogImageUrl: '',
            noIndex: false,
          },
        },
        'Document Name',
      )

      expect(result.title).toBe('Custom SEO Title')
    })

    it('falls back to the document name when the title field is empty', () => {
      const result = documentMetaToMetadata(
        {
          type: 'page',
          fields: {
            title: '',
            description: '',
            ogImageUrl: '',
            noIndex: false,
          },
        },
        'Document Name',
      )

      expect(result.title).toBe('Document Name')
    })

    it('sets no title when neither the field nor a fallback is provided', () => {
      const result = documentMetaToMetadata({
        type: 'page',
        fields: { title: '', description: '', ogImageUrl: '', noIndex: false },
      })

      expect(result.title).toBeUndefined()
    })
  })

  describe('page', () => {
    it('maps description to both description and og:description', () => {
      const result = documentMetaToMetadata({
        type: 'page',
        fields: {
          title: '',
          description: 'A page',
          ogImageUrl: '',
          noIndex: false,
        },
      })

      expect(result.description).toBe('A page')
      expect(result.openGraph?.description).toBe('A page')
      expect(result.openGraph?.images).toBeUndefined()
      expect(result.robots).toBeUndefined()
    })

    it('adds an og:image when ogImageUrl is set', () => {
      const result = documentMetaToMetadata({
        type: 'page',
        fields: {
          title: '',
          description: 'A page',
          ogImageUrl: 'https://example.com/og.png',
          noIndex: false,
        },
      })

      expect(result.openGraph?.images).toEqual([
        { url: 'https://example.com/og.png' },
      ])
    })

    it('emits robots noindex when noIndex is set', () => {
      const result = documentMetaToMetadata({
        type: 'page',
        fields: { title: '', description: '', ogImageUrl: '', noIndex: true },
      })

      expect(result.robots).toEqual({ index: false, follow: false })
    })

    it('omits openGraph and robots entirely when the page has no metadata', () => {
      const result = documentMetaToMetadata({
        type: 'page',
        fields: { title: '', description: '', ogImageUrl: '', noIndex: false },
      })

      expect(result).toEqual({})
    })
  })
})
