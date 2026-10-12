import type { RowReorder } from '#ui/data-grid'

import { type CollectionTreeNode, toTree } from '#content/collections/tree.js'

import type { CollectionRow } from './collection-row.js'

/** Most items a tree collection shows as a tree; larger ones list flat. */
export const TREE_ITEMS_MAX = 2000

/** A grid row of a tree collection with the rows below it. */
export interface CollectionTreeRow extends CollectionRow {
  parentId: string | null
  depth: number
  subRows: CollectionTreeRow[]
}

interface TreeSource {
  id: string
  data: object
  row: CollectionRow
}

function treeRow(
  node: CollectionTreeNode<TreeSource>,
  parentId: string | null,
  depth: number,
): CollectionTreeRow {
  return {
    ...node.item.row,
    parentId,
    depth,
    subRows: node.children.map((child) =>
      treeRow(child, node.item.id, depth + 1),
    ),
  }
}

function flatten(rows: readonly CollectionTreeRow[]): CollectionTreeRow[] {
  return rows.flatMap((row) => [row, ...flatten(row.subRows)])
}

/** The rows as trees by their `parentField`, with every row by id. */
export function collectionTree(
  rows: readonly CollectionRow[],
  parentField: string,
) {
  const roots = toTree(
    rows.map((row) => ({
      id: row.rowId,
      data: (row.draftData ?? {}) as object,
      row,
    })),
    parentField,
  ).map((node) => treeRow(node, null, 0))
  const byId = new Map(flatten(roots).map((row) => [row.rowId, row]))
  return { roots, byId }
}

export type CollectionTree = ReturnType<typeof collectionTree>

/** Deepest rows first, one group per depth, so children go before their parents. */
export function deepestFirst(
  rows: readonly CollectionRow[],
  { byId }: CollectionTree,
) {
  const groups = Map.groupBy(rows, (row) => byId.get(row.rowId)?.depth ?? 0)
  return [...groups.keys()]
    .toSorted((a, b) => b - a)
    .map((depth) => groups.get(depth)!)
}

/**
 * The move among its own siblings that a drop in the tree grid makes; null
 * when the drop leaves the row's sibling group, since parents change in the
 * item form.
 */
export function siblingMove(
  { row, previous, next }: RowReorder<CollectionTreeRow>,
  { roots, byId }: CollectionTree,
): RowReorder<CollectionTreeRow> | null {
  const group = row.parentId === null ? roots : byId.get(row.parentId)?.subRows
  const siblings = (group ?? []).filter(({ rowId }) => rowId !== row.rowId)
  const memberOf = (candidate: CollectionTreeRow | null) => {
    let current = candidate
    while (current && current.parentId !== row.parentId) {
      current = current.parentId ? (byId.get(current.parentId) ?? null) : null
    }
    return current
  }
  if (next?.parentId === row.parentId) {
    const index = siblings.findIndex(({ rowId }) => rowId === next.rowId)
    return { row, previous: siblings[index - 1] ?? null, next }
  }
  if (!memberOf(previous) || memberOf(next)) return null
  return { row, previous: siblings.at(-1) ?? null, next: null }
}
