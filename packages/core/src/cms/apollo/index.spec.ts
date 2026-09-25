import { gql } from '@apollo/client'
import { describe, expect, it } from 'vitest'

import { createCmsCache } from './index.js'

const PAGE = gql`
  query TrashPage($first: Int, $after: Cursor) {
    orphanedDocuments(first: $first, after: $after) {
      nodes {
        nodeId
      }
    }
  }
`

const page = (...ids: string[]) => ({
  orphanedDocuments: {
    __typename: 'OrphanedDocumentConnection',
    nodes: ids.map((nodeId) => ({ __typename: 'OrphanedDocument', nodeId })),
  },
})

describe('cursor connection merge', () => {
  it('skips rows a shifted next page repeats', () => {
    const cache = createCmsCache()
    cache.writeQuery({
      query: PAGE,
      variables: { first: 2 },
      data: page('a', 'b'),
    })
    cache.writeQuery({
      query: PAGE,
      variables: { first: 2, after: 'cursor' },
      data: page('b', 'c'),
    })

    const result = cache.readQuery<ReturnType<typeof page>>({
      query: PAGE,
      variables: { first: 2 },
    })
    expect(result?.orphanedDocuments.nodes.map((node) => node.nodeId)).toEqual([
      'a',
      'b',
      'c',
    ])
  })
})
