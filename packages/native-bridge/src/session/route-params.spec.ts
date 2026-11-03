import { expect, it } from 'vitest'

import { readRouteParams } from './route-params.js'

it('reads the node, kind and variant to open', () => {
  expect(readRouteParams('?node=n1&kind=symbol&variant=v1')).toEqual({
    treeRowId: 'n1',
    kind: 'symbol',
    variantId: 'v1',
    richtext: null,
    group: null,
  })
})

it("reads the group of the native editor's pages", () => {
  expect(readRouteParams('?node=n1&group=editor-1').group).toBe('editor-1')
  expect(readRouteParams('?node=n1&group=').group).toBeNull()
})

it('opens a document node in its default variant when only the node is given', () => {
  expect(readRouteParams('?node=n1')).toEqual({
    treeRowId: 'n1',
    kind: 'document',
    variantId: null,
    richtext: null,
    group: null,
  })
})

it('falls back to documents for unknown kinds and opens nothing without a node', () => {
  expect(readRouteParams('?node=&kind=folder&variant=')).toEqual({
    treeRowId: null,
    kind: 'document',
    variantId: null,
    richtext: null,
    group: null,
  })
})

it('opens the full screen editor on a field named by target and field', () => {
  expect(
    readRouteParams('?node=n1&surface=richtext&target=hero&field=items.0.body'),
  ).toMatchObject({
    treeRowId: 'n1',
    richtext: { nodeId: 'hero', fieldPath: 'items.0.body' },
  })
})

it('shows the canvas for another surface or without a target or field', () => {
  for (const search of [
    '?node=n1&surface=canvas&target=hero&field=body',
    '?node=n1&surface=richtext&field=body',
    '?node=n1&surface=richtext&target=hero&field=',
  ]) {
    expect(readRouteParams(search).richtext).toBeNull()
  }
})
