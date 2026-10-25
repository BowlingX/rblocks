import type { MockLink } from '@apollo/client/testing'

import { waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { PendingChanges } from './diff-variants.js'

import { createHarness } from '../symbol-tree/__tests__/apollo-harness.js'
import {
  DeleteDocumentVariantMutation,
  FetchDocumentVariantsQuery,
} from './operations.js'
import { saveVariants } from './save-variants.js'

function deleteMock(variantId: string, fails = false): MockLink.MockedResponse {
  return {
    request: { query: DeleteDocumentVariantMutation, variables: { variantId } },
    ...(fails
      ? { error: new Error(`delete ${variantId} failed`) }
      : {
          result: {
            data: {
              deleteDocumentVariant: {
                __typename: 'DeleteDocumentVariantPayload',
                clientMutationId: null,
              },
            },
          },
        }),
  }
}

const listMock: MockLink.MockedResponse = {
  request: {
    query: FetchDocumentVariantsQuery,
    variables: { documentId: 'd1' },
  },
  result: {
    data: {
      documentVariants: { __typename: 'DocumentVariantConnection', nodes: [] },
    },
  },
}

const deleting = (...toDelete: string[]): PendingChanges => ({
  toUpdate: [],
  toCreate: [],
  toDelete,
})

describe('saveVariants', () => {
  it('refetches the list once, after every write', async () => {
    const { client, operations } = createHarness([
      deleteMock('v1'),
      deleteMock('v2'),
      listMock,
    ])

    await saveVariants(client, 'd1', deleting('v1', 'v2'))

    expect(operations).toEqual([
      'DeleteDocumentVariant',
      'DeleteDocumentVariant',
      'FetchDocumentVariants',
    ])
  })

  it('fails with the failed write and still refetches the list', async () => {
    const { client, operations } = createHarness([
      deleteMock('v1', true),
      deleteMock('v2'),
      listMock,
    ])

    await expect(
      saveVariants(client, 'd1', deleting('v1', 'v2')),
    ).rejects.toThrow('delete v1 failed')

    await waitFor(() =>
      expect(operations).toEqual([
        'DeleteDocumentVariant',
        'DeleteDocumentVariant',
        'FetchDocumentVariants',
      ]),
    )
  })

  it('leaves the list alone when there is nothing to write', async () => {
    const { client, operations } = createHarness()

    await saveVariants(client, 'd1', deleting())

    expect(operations).toEqual([])
  })
})
