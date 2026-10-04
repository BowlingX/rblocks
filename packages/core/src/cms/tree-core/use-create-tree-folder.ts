import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import type { CreatedFolder, TreeOperations, TreeRowLike } from './types.js'

import {
  FolderNameConflictError,
  isFolderNameConflict,
} from './folder-errors.js'
import { ROOT_SUBTREE_VARS } from './root-subtree-vars.js'
import {
  type SubtreeSource,
  useNextOrderIndex,
} from './use-next-order-index.js'

function throwFolderCreateError(error: unknown, name: string): never {
  if (isFolderNameConflict(error)) {
    throw new FolderNameConflictError(name)
  }
  throw error
}

function requireCreatedRowId(data: CreatedFolder | null | undefined) {
  const rowId = data?.created?.result?.rowId
  if (!rowId) throw new Error('addFolder returned no result')
  return rowId
}

export interface CreateFolderInput {
  name: string
  parentId?: string | null
}

/** Creates a folder at the end of its siblings and resolves with the new row id. */
export function useCreateTreeFolder<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(tree: SubtreeSource<TOps, TRow, TNode>) {
  const [addFolder] = useMutation(tree.operations.addFolder)
  const nextOrderIndex = useNextOrderIndex(tree)

  return useCallback(
    async ({ name, parentId = null }: CreateFolderInput) => {
      const result = await addFolder({
        variables: { parentId, name, orderIndex: nextOrderIndex(parentId) },
        refetchQueries: [
          { query: tree.operations.fetchSubtree, variables: ROOT_SUBTREE_VARS },
        ],
        awaitRefetchQueries: true,
      }).catch((error: unknown) => throwFolderCreateError(error, name))
      return requireCreatedRowId(result.data)
    },
    [addFolder, nextOrderIndex, tree],
  )
}
