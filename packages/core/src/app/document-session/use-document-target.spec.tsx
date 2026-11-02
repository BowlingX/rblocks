import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { FetchDocumentTreeNodeQuery } from '#cms/document-tree'
import { FetchDocumentVariantsQuery } from '#cms/document-variants'
import { createHarness } from '#cms/symbol-tree/__tests__/apollo-harness.jsx'

import { useDocumentTarget } from './use-document-target.js'

const DOC = '00000000-0000-0000-0000-00000000aaaa'
const ROW = '00000000-0000-0000-0000-00000000bbbb'

function nodeMock(defaultVariant: string) {
  return {
    request: { query: FetchDocumentTreeNodeQuery, variables: { rowId: ROW } },
    result: {
      data: {
        documentTrees: {
          __typename: 'DocumentTreesConnection',
          nodes: [
            {
              __typename: 'PageNode',
              rowId: ROW,
              parentId: null,
              slug: 'home',
              orderIndex: 'a0',
              sortPath: 'a0',
              name: 'Home',
              nodeType: 'page',
              icon: null,
              slugPath: 'home',
              type: 'page',
              documentId: DOC,
              defaultVariant: {
                __typename: 'DocumentVariant',
                rowId: defaultVariant,
              },
            },
          ],
        },
      },
    },
  }
}

function variant(rowId: string, orderIndex: string) {
  return {
    __typename: 'DocumentVariant',
    rowId,
    documentId: DOC,
    displayName: rowId,
    startAt: null,
    endAt: null,
    orderIndex,
    status: 'draft',
  }
}

function variantsMock(...nodes: ReturnType<typeof variant>[]) {
  return {
    request: {
      query: FetchDocumentVariantsQuery,
      variables: { documentId: DOC },
    },
    result: {
      data: {
        documentVariants: { __typename: 'DocumentVariantsConnection', nodes },
      },
    },
  }
}

function renderTarget(variantId: string | null) {
  const { wrapper } = createHarness([
    nodeMock('a'),
    variantsMock(variant('a', 'a0'), variant('b', 'm0')),
  ])
  return renderHook(
    () => useDocumentTarget({ treeRowId: ROW, kind: 'document', variantId }),
    { wrapper },
  )
}

describe('useDocumentTarget', () => {
  it('opens the default variant of the node when none is requested', async () => {
    const { result } = renderTarget(null)
    await waitFor(() =>
      expect(result.current.target).toEqual({
        treeRowId: ROW,
        kind: 'document',
        documentId: DOC,
        variantId: 'a',
      }),
    )
    expect(result.current.documentId).toBe(DOC)
  })

  it('opens a requested variant once the variant list confirms it', async () => {
    const { result } = renderTarget('b')
    expect(result.current.target).toBeNull()
    await waitFor(() => expect(result.current.target?.variantId).toBe('b'))
  })

  it('falls back to the default for a variant the document does not have', async () => {
    const { result } = renderTarget('gone')
    await waitFor(() => expect(result.current.target?.variantId).toBe('a'))
  })

  it('stays closed without a tree node', () => {
    const { wrapper } = createHarness()
    const { result } = renderHook(
      () => useDocumentTarget({ treeRowId: null, kind: null, variantId: null }),
      { wrapper },
    )
    expect(result.current).toEqual({
      target: null,
      documentId: null,
      loading: false,
      error: undefined,
    })
  })
})
