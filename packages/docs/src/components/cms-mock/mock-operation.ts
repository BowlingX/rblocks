import type { OperationVariables, TypedDocumentNode } from '@apollo/client'
import type { GraphQLCodegenDataMasking } from '@apollo/client/masking'
import type { MockLink } from '@apollo/client/testing'
import type { ResultOf } from '@rblocks/core/cms/tree-core'

type Unmasked<TData> = GraphQLCodegenDataMasking.Unmasked<TData>

export type DataOf<T> = Unmasked<ResultOf<T>>

export const lastPage = {
  __typename: 'PageInfo' as const,
  hasNextPage: false,
  endCursor: null,
}

export function mockOperation<TData, TVariables extends OperationVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  data: (variables: TVariables) => Unmasked<TData>,
): MockLink.MockedResponse<Unmasked<TData>, TVariables> {
  return {
    request: { query, variables: () => true },
    maxUsageCount: Number.POSITIVE_INFINITY,
    delay: 120,
    result: (variables) => ({ data: data(variables) }),
  }
}
