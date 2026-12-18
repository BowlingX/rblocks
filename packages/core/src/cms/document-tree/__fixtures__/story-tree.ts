import { HttpResponse } from 'msw/http'

import {
  type FetchSubtreeQuery,
  mockFetchSubtreeQueryBlocks,
} from '#cms/static/__mocks__/msw.js'

export const HOME_DOCUMENT_ID = '11111111-1111-4111-8111-111111111111'
export const WIDGETS_DOCUMENT_ID = '22222222-2222-4222-8222-222222222222'
export const MISSING_DOCUMENT_ID = '33333333-3333-4333-8333-333333333333'

type MockTreeRow = NonNullable<
  NonNullable<FetchSubtreeQuery['subtree']>['nodes'][number]
>

/** Home, plus a Products folder holding Widgets. */
export const storyTreeRows: MockTreeRow[] = [
  {
    __typename: 'PageNode',
    rowId: 'row-home',
    parentId: null,
    slug: 'home',
    orderIndex: 'a0',
    sortPath: 'a0',
    name: 'Home',
    nodeType: 'document',
    icon: null,
    slugPath: 'home',
    type: null,
    documentId: HOME_DOCUMENT_ID,
  },
  {
    __typename: 'DocumentFolder',
    rowId: 'row-products',
    parentId: null,
    slug: null,
    orderIndex: 'a1',
    sortPath: 'a1',
    name: 'Products',
    nodeType: 'folder',
    icon: null,
  },
  {
    __typename: 'PageNode',
    rowId: 'row-widgets',
    parentId: 'row-products',
    slug: 'widgets',
    orderIndex: 'a0',
    sortPath: 'a1.a0',
    name: 'Widgets',
    nodeType: 'document',
    icon: null,
    slugPath: 'products/widgets',
    type: 'product',
    documentId: WIDGETS_DOCUMENT_ID,
  },
]

export const storyTreeHandlers = [
  mockFetchSubtreeQueryBlocks(() =>
    HttpResponse.json({
      data: {
        subtree: { __typename: 'DocumentTreeConnection', nodes: storyTreeRows },
      },
    }),
  ),
]
