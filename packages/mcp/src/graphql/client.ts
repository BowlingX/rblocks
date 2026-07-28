import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { executeGraphQL } from '@rblocks/core/cms'

export interface GraphQLClient {
  <TData, TVars>(
    document: TypedDocumentNode<TData, TVars>,
    variables: TVars,
  ): Promise<TData>
}

/**
 * Runs GraphQL as the user behind the MCP request, by forwarding their bearer
 * token verbatim.
 */
export function createGraphQLClient(options: {
  endpoint: string
  token: string
  fetchFn?: typeof fetch
}): GraphQLClient {
  return async function execute<TData, TVars>(
    document: TypedDocumentNode<TData, TVars>,
    variables: TVars,
  ): Promise<TData> {
    return await executeGraphQL(document, variables, {
      endpoint: options.endpoint,
      authToken: options.token,
      ...(options.fetchFn ? { fetchFn: options.fetchFn } : {}),
    })
  }
}
