import { describe, expect, it } from 'vitest'

import { editorPreviewUrl } from './preview-link.js'

const EDITOR = 'https://app.example.com/editor'

describe('editorPreviewUrl', () => {
  it('links a draft variant of a page', () => {
    expect(
      editorPreviewUrl(EDITOR, 'page', 'row-1', 'draft', {
        kind: 'document',
        documentId: 'doc-1',
        context: { at: null, variants: ['v-1'] },
        published: false,
      }),
    ).toBe(`${EDITOR}#/documents/row-1/preview?v=v-1`)
  })

  it('links the published mirror with a simulated date', () => {
    expect(
      editorPreviewUrl(EDITOR, 'symbol', 'row-2', 'published', {
        kind: 'document',
        documentId: 'doc-2',
        context: { at: '2031-12-15T12:00:00.000Z' },
        published: true,
      }),
    ).toBe(
      `${EDITOR}#/symbols/row-2/preview?source=live&at=2031-12-15T12%3A00%3A00.000Z`,
    )
  })

  it('keeps the variant for a template shown with published symbols', () => {
    expect(
      editorPreviewUrl(EDITOR, 'template', 'row-3', 'published', {
        kind: 'document',
        documentId: 'doc-3',
        context: { at: null, variants: ['v-3'] },
        published: false,
        publishedSymbols: true,
      }),
    ).toBe(`${EDITOR}#/templates/row-3/preview?v=v-3&source=live`)
  })
})
