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

  describe('blog-post', () => {
    it('maps excerpt, author, article og:type, and resolved cover image', () => {
      const result = documentMetaToMetadata({
        type: 'blog-post',
        fields: {
          title: '',
          description: 'Teaser',
          author: 'Ada',
          cover: {
            input: { url: 'cover.png' },
            status: 'resolved',
            data: { alt: 'Cover', width: 1200, height: 630 },
            error: undefined,
          },
          tags: ['news'],
        },
      })

      expect(result.description).toBe('Teaser')
      expect(result.openGraph).toMatchObject({
        type: 'article',
        description: 'Teaser',
        authors: ['Ada'],
        images: [{ url: 'cover.png', width: 1200, height: 630, alt: 'Cover' }],
      })
    })

    it('omits og:image and authors when cover is errored and author is empty', () => {
      const result = documentMetaToMetadata({
        type: 'blog-post',
        fields: {
          title: '',
          description: 'Teaser',
          author: '',
          cover: {
            input: { url: 'cover.png' },
            status: 'error',
            data: undefined,
            error: new Error('boom'),
          },
          tags: [],
        },
      })

      const openGraph = result.openGraph as {
        images?: unknown
        authors?: unknown
      }
      expect(openGraph.images).toBeUndefined()
      expect(openGraph.authors).toBeUndefined()
    })

    it('omits og:image when the resolved cover has no url', () => {
      const result = documentMetaToMetadata({
        type: 'blog-post',
        fields: {
          title: '',
          description: 'Teaser',
          author: 'Ada',
          cover: {
            input: { url: '' },
            status: 'resolved',
            data: { alt: '', width: 0, height: 0 },
            error: undefined,
          },
          tags: [],
        },
      })

      const openGraph = result.openGraph as { images?: unknown }
      expect(openGraph.images).toBeUndefined()
    })
  })
})
