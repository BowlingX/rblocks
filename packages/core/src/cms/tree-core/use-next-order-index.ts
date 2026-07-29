import { useCallback } from 'react'

import type { OperationVariables, TypedDocumentNode } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'

import { nextOrderIndex } from '#cms/tree-order'

import { getSiblings, type TreeRows } from './compute-drop-target.js'

export function useNextOrderIndex<TVars extends OperationVariables>(
  query: TypedDocumentNode<unknown, TVars>,
  readRows: (data: unknown) => TreeRows,
  variables: TVars,
) {
  const client = useApolloClient()
  return useCallback(
    (parentId: string | null) => {
      const data = client.readQuery({ query, variables })
      return nextOrderIndex(getSiblings(readRows(data), parentId))
    },
    [client, query, readRows, variables],
  )
}
