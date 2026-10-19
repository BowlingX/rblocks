import { describe, expect, it } from 'vitest'

import { GraphQLRequestError } from '#cms/execute-graphql.js'

import { collectionWriteFailure } from './write-failure.js'

const refused = (...errors: GraphQLRequestError['errors']) =>
  new GraphQLRequestError('refused', 200, errors)

const conflict = {
  itemId: 'a',
  field: 'slug',
  value: 'x',
  ref: false,
  holderId: 'b',
  holderTitle: 'B',
}

describe('collectionWriteFailure', () => {
  it.each([
    [
      { code: 'INVALID_INPUT', fieldErrors: [{ path: 't', message: 'm' }] },
      { code: 'INVALID_INPUT', fieldErrors: [{ path: 't', message: 'm' }] },
    ],
    [
      { code: 'COLLECTION_VALUE_TAKEN', detail: [conflict, { itemId: 'c' }] },
      { code: 'COLLECTION_VALUE_TAKEN', conflicts: [conflict] },
    ],
    [
      {
        code: 'COLLECTION_PARENT_INVALID',
        detail: { field: 'parent', reason: 'cycle', ids: ['a'] },
      },
      {
        code: 'COLLECTION_PARENT_INVALID',
        parent: { field: 'parent', reason: 'cycle', ids: ['a'] },
      },
    ],
    [
      {
        code: 'COLLECTION_ITEM_DELETED',
        detail: [{ itemId: 'a', title: null }],
      },
      {
        code: 'COLLECTION_ITEM_DELETED',
        items: [{ itemId: 'a', title: null }],
      },
    ],
    [
      { code: 'COLLECTION_ITEM_CONFLICT', detail: { revision: 3 } },
      { code: 'COLLECTION_ITEM_CONFLICT', revision: 3 },
    ],
    [
      { code: 'COLLECTION_CASCADE_TOO_LARGE', detail: { count: 10_001 } },
      { code: 'COLLECTION_CASCADE_TOO_LARGE', count: 10_001 },
    ],
  ])('reads %o', (entry, failure) => {
    expect(
      collectionWriteFailure(refused({ message: 'refused', ...entry })),
    ).toEqual(failure)
  })

  it('skips entries without the detail they explain', () => {
    expect(
      collectionWriteFailure(
        refused(
          { message: 'no detail', code: 'COLLECTION_VALUE_TAKEN' },
          { message: 'other', code: 'COLLECTION_RETIRED' },
          {
            message: 'stale',
            code: 'COLLECTION_ITEM_CONFLICT',
            detail: { revision: 2 },
          },
        ),
      ),
    ).toEqual({ code: 'COLLECTION_ITEM_CONFLICT', revision: 2 })
    expect(collectionWriteFailure(new Error('network'))).toBeNull()
  })
})
