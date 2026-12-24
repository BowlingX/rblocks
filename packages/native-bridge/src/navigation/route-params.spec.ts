import { expect, it } from 'vitest'

import {
  pageSurface,
  readRouteParams,
  routeSearch,
  routeSurface,
} from './route-params.js'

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
    richtext: {
      target: { kind: 'node', nodeId: 'hero' },
      fieldPath: 'items.0.body',
    },
  })
})

it('shows the canvas for another surface or without a field', () => {
  for (const search of [
    '?node=n1&surface=canvas&target=hero&field=body',
    '?node=n1&surface=richtext&target=hero&field=',
  ]) {
    expect(readRouteParams(search).richtext).toBeNull()
  }
})

it('puts a route in place of the one a query names and keeps the other parameters', () => {
  const search = routeSearch(
    '?node=n1&variant=v1&surface=richtext&target=hero&field=body&group=g1&id=story',
    { treeRowId: 'n2', kind: 'document', variantId: null, richtext: null },
  )
  expect(search).toBe('?group=g1&id=story&node=n2')
  expect(readRouteParams(search)).toEqual({
    treeRowId: 'n2',
    kind: 'document',
    variantId: null,
    richtext: null,
    group: 'g1',
  })
})

it('writes every part of a route as the page reads it back', () => {
  const route = {
    treeRowId: 'n3',
    kind: 'symbol',
    variantId: 'v3',
    richtext: {
      target: { kind: 'node', nodeId: 'hero' },
      fieldPath: 'items.0.body',
    },
  } as const
  const search = routeSearch('?group=g1', route)
  expect(search).toBe(
    '?group=g1&node=n3&kind=symbol&variant=v3&surface=richtext&target=hero&field=items.0.body',
  )
  expect(readRouteParams(search)).toEqual({ ...route, group: 'g1' })
  expect(
    routeSearch(search, { ...route, treeRowId: null, richtext: null }),
  ).toBe('?group=g1&kind=symbol&variant=v3')
})

it("names a field of the document's properties without a target", () => {
  const route = {
    treeRowId: 'n3',
    kind: 'document',
    variantId: null,
    richtext: { target: { kind: 'document' }, fieldPath: 'teaser' },
  } as const
  const search = routeSearch('', route)
  expect(search).toBe('?node=n3&surface=richtext&field=teaser')
  expect(readRouteParams(search)).toEqual({ ...route, group: null })
})

it('shows a field on the richtext surface and anything else on the canvas', () => {
  expect(
    routeSurface({
      richtext: { target: { kind: 'document' }, fieldPath: 'teaser' },
    }),
  ).toBe('richtext')
  expect(routeSurface({ richtext: null })).toBe('canvas')
})

it('opens the site and value pages for their surface and the route surface otherwise', () => {
  expect(pageSurface('?surface=site')).toBe('site')
  expect(pageSurface('?surface=richtextValue')).toBe('richtextValue')
  expect(pageSurface('?surface=richtext&target=hero&field=body')).toBe(
    'richtext',
  )
  expect(pageSurface('?node=n1')).toBe('canvas')
})
