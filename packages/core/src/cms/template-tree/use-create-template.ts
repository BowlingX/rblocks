'use client'

import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'

import type { CreateTemplateInput } from '#gql/graphql.js'

import { createdNode, ROOT_SUBTREE_VARS } from '#cms/tree-core'

import {
  CreateTemplateMutation,
  FetchTemplateSubtreeQuery,
} from './operations.js'

export function useCreateTemplate() {
  const client = useApolloClient()

  return useCallback(
    async (input: CreateTemplateInput) => {
      const { data } = await client.mutate({
        mutation: CreateTemplateMutation,
        variables: { input },
        refetchQueries: [
          { query: FetchTemplateSubtreeQuery, variables: ROOT_SUBTREE_VARS },
        ],
        awaitRefetchQueries: true,
      })
      return createdNode(data?.created)
    },
    [client],
  )
}
