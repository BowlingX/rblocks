import type { TypedDocumentNode } from '@apollo/client'
import type { GraphQLCodegenDataMasking } from '@apollo/client/masking'
import type { MockLink } from '@apollo/client/testing'
import type { ResultOf, VariablesOf } from '@rblocks/core/cms/tree-core'

export type DataOf<T> = GraphQLCodegenDataMasking.Unmasked<ResultOf<T>>

export function mockOperation<
  // oxlint-disable-next-line no-explicit-any
  TQuery extends TypedDocumentNode<any, any>,
>(
  query: TQuery,
  data: (variables: VariablesOf<TQuery>) => DataOf<TQuery>,
): MockLink.MockedResponse<ResultOf<TQuery>, VariablesOf<TQuery>> {
  return {
    request: { query, variables: () => true },
    maxUsageCount: Number.POSITIVE_INFINITY,
    delay: 120,
    result: (variables) => ({ data: data(variables) }),
  }
}
