import type { ApolloClient, OperationVariables } from '@apollo/client'
import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import type { GraphQLClient } from '#graphql/client.js'

export function graphQLClientOver(client: ApolloClient): GraphQLClient {
  return async <TData, TVars>(
    document: TypedDocumentNode<TData, TVars>,
    variables: TVars,
  ) => {
    const { data } = await client.query<TData, OperationVariables>({
      query: document,
      variables: variables as OperationVariables,
      /* explicitly opt out of the cache here for tool calls */
      fetchPolicy: 'no-cache',
    })
    if (!data) throw new Error('GraphQL response missing data')
    return data as TData
  }
}
