import { describe, expect, it } from 'vitest'

import { fetchedDocumentCacheTags, slugCacheTags } from './cache.js'

const variant = {
  __typename: 'DocumentVariant' as const,
  rowId: 'variant-1',
  documentId: 'doc-1',
  displayName: 'Baseline',
  startAt: null,
  endAt: null,
}

describe('fetchedDocumentCacheTags', () => {
  it('tags the variant only when nothing else is fetched', () => {
    const tags = fetchedDocumentCacheTags(
      { variant, inlinedSymbolIds: [] },
      'page',
    )

    expect(tags).toEqual(['variant:variant-1'])
  })

  it('maps inlined symbols for pages', () => {
    const tags = fetchedDocumentCacheTags(
      { variant, inlinedSymbolIds: ['sym-a', 'sym-b'] },
      'page',
    )

    expect(tags).toEqual(['variant:variant-1', 'symbol:sym-a', 'symbol:sym-b'])
  })

  it('tags the own document for symbols', () => {
    const tags = fetchedDocumentCacheTags(
      { variant, inlinedSymbolIds: ['sym-nested'] },
      'symbol',
    )

    expect(tags).toEqual([
      'variant:variant-1',
      'symbol:sym-nested',
      'symbol:doc-1',
    ])
  })
})

describe('slugCacheTags', () => {
  it('tags the page and the subtree of every ancestor path', () => {
    expect(slugCacheTags('/products/widgets/blue')).toEqual([
      'page:products/widgets/blue',
      'subtree:products',
      'subtree:products/widgets',
    ])
  })

  it('tags only the page for the homepage', () => {
    expect(slugCacheTags('/')).toEqual(['page:/'])
  })
})
