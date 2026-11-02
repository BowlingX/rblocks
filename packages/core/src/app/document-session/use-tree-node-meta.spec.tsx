import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { FetchDocumentTreeNodeQuery } from '#cms/document-tree'
import { createHarness } from '#cms/symbol-tree/__tests__/apollo-harness.jsx'

import { nodeMeta, useTreeNodeMeta } from './use-tree-node-meta.js'

describe('nodeMeta', () => {
  it('reads the document id and server-resolved default variant', () => {
    expect(
      nodeMeta(
        { __typename: 'PageNode', documentId: 'doc-1' },
        { defaultVariant: { rowId: 'var-1' } },
        'PageNode',
      ),
    ).toEqual({ documentId: 'doc-1', defaultVariantIdFromDb: 'var-1' })
  })

  it('keys a template by its document id', () => {
    expect(
      nodeMeta({ __typename: 'Template', documentId: 'tpl-1' }, {}, 'Template'),
    ).toEqual({ documentId: 'tpl-1', defaultVariantIdFromDb: 'tpl-1' })
  })

  it('nulls missing ids instead of leaving them undefined', () => {
    expect(nodeMeta({ __typename: 'Symbol' }, {}, 'Symbol')).toEqual({
      documentId: null,
      defaultVariantIdFromDb: null,
    })
  })

  it('ignores folders and missing rows', () => {
    expect(
      nodeMeta({ __typename: 'DocumentFolder' }, {}, 'PageNode'),
    ).toBeNull()
    expect(nodeMeta(null, null, 'PageNode')).toBeNull()
  })
})

describe('useTreeNodeMeta', () => {
  it('reports a failed node query instead of a missing node', async () => {
    const { wrapper } = createHarness([
      {
        request: {
          query: FetchDocumentTreeNodeQuery,
          variables: { rowId: 'row-1' },
        },
        error: new Error('offline'),
      },
    ])

    const { result } = renderHook(() => useTreeNodeMeta('row-1', 'document'), {
      wrapper,
    })

    await waitFor(() => expect(result.current.error?.message).toBe('offline'))
    expect(result.current.meta).toBeNull()
  })
})
