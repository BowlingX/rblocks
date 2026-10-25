import type { ReactNode } from 'react'

import { ApolloClient, ApolloLink } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { MockLink, MockSubscriptionLink } from '@apollo/client/testing'
import { getMainDefinition } from '@apollo/client/utilities'
import { act, waitFor } from '@testing-library/react'
import { expect } from 'vitest'

import type { SymbolTreeRowFragment } from '#gql/graphql.js'

import { createCmsCache } from '#cms/apollo'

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
    icon: null,
    documentId: fields.documentId,
  }
}

export function subtreeData(rows: SymbolTreeRowFragment[]) {
  return {
    subtree: {
      __typename: 'SymbolTreeConnection' as const,
      nodes: rows,
    },
  }
}

export function subtreeMock(
  rows: SymbolTreeRowFragment[],
  delay?: number,
  rootId: string | null = null,
): MockLink.MockedResponse {
  return {
    request: {
      query: FetchSymbolSubtreeQuery,
      variables: { rootId },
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

/** Waits for the initial fetch and the resync after it. */
export async function loaded(harness: ReturnType<typeof createHarness>) {
  await waitFor(() => expect(harness.fetchCount.current).toBe(2))
  await flush()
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
  const operations: string[] = []
  const countingLink = new ApolloLink((operation, forward) => {
    operations.push(operation.operationName ?? '')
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
    cache: createCmsCache(),
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApolloProvider client={client}>{children}</ApolloProvider>
  )
  return { client, wrapper, subscriptionLink, fetchCount, operations }
}
