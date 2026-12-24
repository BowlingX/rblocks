import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'

import type { CreatePageInput } from '#gql/graphql.js'

import { createdNode, ROOT_SUBTREE_VARS } from '#cms/tree-core'

import { CreatePageMutation, FetchSubtreeQuery } from './operations.js'

/** Creates a page with its document in one mutation, blank or from a template. */
export function useCreateDocument() {
  const client = useApolloClient()

  return useCallback(
    async (input: CreatePageInput) => {
      const { data } = await client.mutate({
        mutation: CreatePageMutation,
        variables: { input },
        refetchQueries: [
          { query: FetchSubtreeQuery, variables: ROOT_SUBTREE_VARS },
        ],
        awaitRefetchQueries: true,
      })
      return createdNode(data?.created)
    },
    [client],
  )
}
