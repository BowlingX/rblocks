import {
  ROOT_SUBTREE_VARS,
  useNextOrderIndex as useNextOrderIndexCore,
} from '#cms/tree-core'

import { FetchSubtreeQuery } from './operations.js'
import { type TreeNodes } from './use-document-tree-data.js'

function readRows(data: unknown) {
  const conn = (
    data as { fetchSubtree?: { nodes?: readonly unknown[] } } | null
  )?.fetchSubtree
  return (conn?.nodes ?? []) as unknown as TreeNodes
}

export function useNextOrderIndex() {
  return useNextOrderIndexCore(FetchSubtreeQuery, readRows, ROOT_SUBTREE_VARS)
}
