import { expect, it } from 'vitest'

import { readRouteParams } from './route-params.js'

it('reads the node, kind and variant to open', () => {
  expect(readRouteParams('?node=n1&kind=symbol&variant=v1')).toEqual({
    treeRowId: 'n1',
    kind: 'symbol',
    variantId: 'v1',
  })
})

it('opens a document node in its default variant when only the node is given', () => {
  expect(readRouteParams('?node=n1')).toEqual({
    treeRowId: 'n1',
    kind: 'document',
    variantId: null,
  })
})

it('falls back to documents for unknown kinds and opens nothing without a node', () => {
  expect(readRouteParams('?node=&kind=folder&variant=')).toEqual({
    treeRowId: null,
    kind: 'document',
    variantId: null,
  })
})
