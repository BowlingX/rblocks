import type { ReactNode } from 'react'

import { ApolloClient, ApolloLink } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { MockLink } from '@apollo/client/testing'
import { renderHook, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'

import { createCmsCache } from '#cms/apollo'
import { PAGE_MAX } from '#content/page.js'

import { CollectionTreeNodesQuery } from './operations.js'
import { useCollectionTreeSource } from './use-collection-tree-source.js'

function item(index: number) {
  return {
    __typename: 'CollectionItem' as const,
    rowId: `item-${index}`,
    draftTitle: `Item ${index}`,
    status: 'draft' as const,
    treePath: [`item-${index}`],
  }
}

it('stops paging at a failed page and reports its error', async () => {
  const afters: unknown[] = []
  const variables = { collection: 'categories', first: PAGE_MAX }
  const pages = new MockLink([
    {
      request: { query: CollectionTreeNodesQuery, variables },
      result: {
        data: {
          collectionItemsList: Array.from({ length: PAGE_MAX }, (_, i) =>
            item(i),
          ),
        },
      },
    },
    {
      request: {
        query: CollectionTreeNodesQuery,
        variables: { ...variables, after: `item-${PAGE_MAX - 1}` },
      },
      error: new Error('page failed'),
    },
  ])
  const link = new ApolloLink((operation, forward) => {
    if (operation.variables['after']) afters.push(operation.variables['after'])
    return forward(operation)
  }).concat(pages)
  const client = new ApolloClient({ cache: createCmsCache(), link })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApolloProvider client={client}>{children}</ApolloProvider>
  )

  const { result } = renderHook(
    () => useCollectionTreeSource('categories', false),
    { wrapper },
  )

  await waitFor(() => expect(result.current.error?.message).toBe('page failed'))
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(afters).toHaveLength(1)
  expect(result.current.dataSource).toBeNull()
})
