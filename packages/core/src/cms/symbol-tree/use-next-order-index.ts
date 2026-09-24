import type { SymbolTreeRowFragment as SymbolTreeRow } from '#gql/graphql.js'

import {
  ROOT_SUBTREE_VARS,
  useNextOrderIndex as useNextOrderIndexCore,
} from '#cms/tree-core'

import { FetchSymbolSubtreeQuery } from './operations.js'

function readRows(data: unknown): SymbolTreeRow[] {
  const conn = (
    data as { fetchSymbolSubtree?: { nodes?: readonly unknown[] } } | null
  )?.fetchSymbolSubtree
  return (conn?.nodes ?? []) as unknown as SymbolTreeRow[]
}

export function useNextOrderIndex() {
  return useNextOrderIndexCore(
    FetchSymbolSubtreeQuery,
    readRows,
    ROOT_SUBTREE_VARS,
  )
}
