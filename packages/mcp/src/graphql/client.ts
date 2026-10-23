import type { TypedDocumentNode } from '@graphql-typed-document-node/core'
import type { AuthInfo } from '@modelcontextprotocol/server'

import { executeGraphQL, isUnauthenticatedError } from '@rblocks/core/cms'

import type {
  BackendCredential,
  BackendCredentials,
} from '#auth/backend-token.js'

export interface GraphQLClient {
  <TData, TVars>(
    document: TypedDocumentNode<TData, TVars>,
    variables: TVars,
  ): Promise<TData>
}

/**
 * Runs GraphQL as the user behind the MCP request, with the backend credential their token was exchanged for.
 * A refused credential is exchanged once more, so a revoked grant surfaces as a refused exchange.
 */
export function createGraphQLClient(options: {
  endpoint: string
  authInfo: AuthInfo
  backendCredentials: BackendCredentials
  fetchFn?: typeof fetch
}) {
  return async function execute<TData, TVars>(
    document: TypedDocumentNode<TData, TVars>,
    variables: TVars,
  ) {
    const run = (credential: BackendCredential) =>
      executeGraphQL(document, variables, {
        endpoint: options.endpoint,
        fetchInit: { headers: credential.headers('POST', options.endpoint) },
        fetchFn: options.fetchFn,
      })
    const credential = await options.backendCredentials(options.authInfo)
    try {
      return await run(credential)
    } catch (error) {
      if (!isUnauthenticatedError(error)) throw error
      return run(
        await options.backendCredentials(options.authInfo, credential.token),
      )
    }
  }
}
