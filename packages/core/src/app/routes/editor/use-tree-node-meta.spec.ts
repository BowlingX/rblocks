import { describe, expect, it } from 'vitest'

import { nodeMeta } from './use-tree-node-meta.js'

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
