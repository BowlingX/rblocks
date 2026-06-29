import { useCallback } from 'react'

import type { OperationVariables, TypedDocumentNode } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'
import { generateKeyBetween } from 'fractional-indexing'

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
      const nodes = readRows(data)
      const lastSibling = getSiblings(nodes, parentId).at(-1) ?? null
      return generateKeyBetween(lastSibling, null)
    },
    [client, query, readRows, variables],
  )
}
