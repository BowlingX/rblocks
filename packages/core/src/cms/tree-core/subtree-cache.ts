import type { ApolloCache } from '@apollo/client'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'

import { ROOT_SUBTREE_VARS } from './root-subtree-vars.js'

/** Rewrites the cached subtree rows; `apply` returns null to keep them unchanged. */
export function updateSubtreeRows<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  cache: ApolloCache,
  descriptor: TreeDescriptor<TOps, TRow, TNode>,
  variables: { rootId: string | null },
  apply: (rows: TRow[]) => TRow[] | null,
) {
  cache.updateQuery(
    { query: descriptor.operations.fetchSubtree, variables },
    (prev) => {
      const existing = descriptor.readSubtreeRows(prev)
      if (!prev || existing === undefined) return prev
      const rows = apply(existing)
      return rows ? descriptor.writeSubtreeRows(prev, rows) : prev
    },
  )
}

/** Appends `row` to the cached whole tree unless a tree-change event added it first. */
export function appendSubtreeRow<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  cache: ApolloCache,
  descriptor: TreeDescriptor<TOps, TRow, TNode>,
  row: TRow,
) {
  updateSubtreeRows(cache, descriptor, ROOT_SUBTREE_VARS, (rows) =>
    rows.some((existing) => existing.rowId === row.rowId)
      ? null
      : [...rows, row],
  )
}

interface SubtreeData {
  subtree?: { nodes: readonly unknown[] } | null
}

interface CreatedData {
  created?: { result?: unknown } | null
}

/** Row access for the `subtree` and `created` root fields every tree aliases its operations to. */
export function treeRowAccess<TRow>() {
  return {
    readSubtreeRows: (data: SubtreeData | null | undefined) =>
      data?.subtree?.nodes.filter((node) => node != null) as TRow[] | undefined,
    writeSubtreeRows: <TData extends SubtreeData>(data: TData, rows: TRow[]) =>
      data.subtree
        ? { ...data, subtree: { ...data.subtree, nodes: rows } }
        : data,
    readAddedRow: (data: CreatedData | null | undefined) =>
      (data?.created?.result ?? null) as TRow | null,
  }
}
