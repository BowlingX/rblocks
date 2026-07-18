import type { ReactNode } from 'react'

import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { MockLink, MockSubscriptionLink } from '@apollo/client/testing'
import { getMainDefinition } from '@apollo/client/utilities'
import { act } from '@testing-library/react'

import type { SymbolTreeRowFragment } from '#gql/graphql.js'

import { FetchSymbolSubtreeQuery } from '../operations.js'

export function symbolRow(fields: {
  rowId: string
  documentId: string
  name: string
  orderIndex?: string
}): SymbolTreeRowFragment {
  const orderIndex = fields.orderIndex ?? 'a0'
  return {
    __typename: 'Symbol',
    rowId: fields.rowId,
    parentId: null,
    slug: fields.name.toLowerCase(),
    slugPath: fields.name.toLowerCase(),
    orderIndex,
    sortPath: orderIndex,
    name: fields.name,
    nodeType: 'symbol',
    documentId: fields.documentId,
  }
}

export function subtreeData(rows: SymbolTreeRowFragment[]) {
  return {
    fetchSymbolSubtree: {
      __typename: 'SymbolTreeConnection' as const,
      nodes: rows,
    },
  }
}

export function subtreeMock(
  rows: SymbolTreeRowFragment[],
  delay?: number,
): MockLink.MockedResponse {
  return {
    request: {
      query: FetchSymbolSubtreeQuery,
      variables: { rootId: null },
    },
    result: { data: subtreeData(rows) },
    ...(delay === undefined ? {} : { delay }),
  }
}

export function seed(client: ApolloClient, rows: SymbolTreeRowFragment[]) {
  client.writeQuery({
    query: FetchSymbolSubtreeQuery,
    variables: { rootId: null },
    data: subtreeData(rows),
  })
}

export async function flush(ms = 10) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
  })
}

export function changedData(
  event: string,
  row: SymbolTreeRowFragment | null,
  id: string | null = row?.rowId ?? null,
) {
  return {
    symbolTreeChanged: {
      __typename: 'SymbolTreeChangedPayload' as const,
      event,
      id,
      row,
    },
  }
}

export function createHarness(mocks: MockLink.MockedResponse[] = []) {
  const fetchCount = { current: 0 }
  const countingLink = new ApolloLink((operation, forward) => {
    if (operation.operationName === 'FetchSymbolSubtree') {
      fetchCount.current += 1
    }
    return forward(operation)
  })
  const subscriptionLink = new MockSubscriptionLink()
  const link = ApolloLink.from([
    countingLink,
    ApolloLink.split(
      ({ query }) => {
        const def = getMainDefinition(query)
        return (
          def.kind === 'OperationDefinition' && def.operation === 'subscription'
        )
      },
      subscriptionLink,
      new MockLink(mocks, { defaultOptions: { delay: 0 } }),
    ),
  ])
  const client = new ApolloClient({
    link,
    cache: new InMemoryCache({
      possibleTypes: { SymbolTree: ['SymbolFolder', 'Symbol'] },
      typePolicies: {
        SymbolFolder: { keyFields: ['rowId'] },
        Symbol: { keyFields: ['rowId'] },
      },
    }),
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApolloProvider client={client}>{children}</ApolloProvider>
  )
  return { client, wrapper, subscriptionLink, fetchCount }
}
