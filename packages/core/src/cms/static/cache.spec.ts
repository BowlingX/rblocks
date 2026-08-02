import { describe, expect, it } from 'vitest'

import { fetchedDocumentCacheTags } from './cache.js'

const variant = {
  rowId: 'variant-1',
  documentId: 'doc-1',
  displayName: 'Baseline',
  startAt: null,
  endAt: null,
}

describe('fetchedDocumentCacheTags', () => {
  it('tags the variant only when nothing else is fetched', () => {
    const tags = fetchedDocumentCacheTags(
      { variant, inlinedSymbolIds: [], breadcrumbSlugs: [] },
      'page',
    )

    expect(tags).toEqual(['variant:variant-1'])
  })

  it('maps inlined symbols and breadcrumb slugs for pages', () => {
    const tags = fetchedDocumentCacheTags(
      {
        variant,
        inlinedSymbolIds: ['sym-a', 'sym-b'],
        breadcrumbSlugs: ['/products', '/products/widgets'],
      },
      'page',
    )

    expect(tags).toEqual([
      'variant:variant-1',
      'symbol:sym-a',
      'symbol:sym-b',
      'page:products',
      'page:products/widgets',
    ])
  })

  it('tags the own document for symbols', () => {
    const tags = fetchedDocumentCacheTags(
      { variant, inlinedSymbolIds: ['sym-nested'], breadcrumbSlugs: [] },
      'symbol',
    )

    expect(tags).toEqual([
      'variant:variant-1',
      'symbol:sym-nested',
      'symbol:doc-1',
    ])
  })
})
