import type { RowReorder } from '#ui/data-grid'

import {
  type CollectionTreeNode,
  idsAbove,
  toTree,
  treeOfPath,
} from '#content/collections/tree.js'
import { isItemReference } from '#fields/reference/helpers.js'

import type { CollectionRow } from './collection-row.js'

/** A grid row of a tree collection with the rows below it. */
export type CollectionTreeRow<TRow extends CollectionRow = CollectionRow> =
  TRow & {
    parentId: string | null
    subRows: CollectionTreeRow<TRow>[]
  }

interface TreeSource<TRow> {
  id: string
  row: TRow
}

function treeRow<TRow extends CollectionRow>(
  node: CollectionTreeNode<TreeSource<TRow>>,
  parentId: string | null,
): CollectionTreeRow<TRow> {
  return {
    ...node.item.row,
    parentId,
    subRows: node.children.map((child) => treeRow(child, node.item.id)),
  }
}

function flatten<TRow extends CollectionRow>(
  rows: readonly CollectionTreeRow<TRow>[],
): CollectionTreeRow<TRow>[] {
  return rows.flatMap((row) => [row, ...flatten(row.subRows)])
}

/** The rows below a tree row, for the data grid. */
export const subRowsOf = <TRow extends CollectionRow>(row: TRow) =>
  (row as CollectionTreeRow<TRow>).subRows

/** The rows as trees by their draft tree paths, with every row by id. */
export function collectionTree<TRow extends CollectionRow>(
  rows: readonly TRow[],
) {
  const roots = toTree(
    rows.map((row) => ({ id: row.rowId, tree: treeOfPath(row.treePath), row })),
  ).map((node) => treeRow(node, null))
  const byId = new Map(flatten(roots).map((row) => [row.rowId, row]))
  return { roots, byId }
}

export type CollectionTree = ReturnType<typeof collectionTree<CollectionRow>>

/** Deleted rows with tree paths through the rows deleted together with them, so `collectionTree` nests them below the row they were deleted with. */
export function trashPaths<TRow extends CollectionRow & { deletedAt: string }>(
  rows: readonly TRow[],
  parentField: string,
): TRow[] {
  const byId = new Map(rows.map((row) => [row.rowId, row]))
  const deletedWith = (row: TRow) => {
    const reference = (row.draftData as Record<string, unknown> | undefined)?.[
      parentField
    ]
    const parent = isItemReference(reference)
      ? byId.get(reference.id)
      : undefined
    return parent?.deletedAt === row.deletedAt ? parent : undefined
  }
  const path = (row: TRow): string[] => {
    const parent = deletedWith(row)
    return [...(parent ? path(parent) : []), row.rowId]
  }
  return rows.map((row) => ({ ...row, treePath: path(row) }))
}

/** The rows with none of the others above them, since deleting or restoring an item of a tree takes the items below it along. */
export function topmost<TRow extends CollectionRow>(rows: readonly TRow[]) {
  const ids = new Set(rows.map((row) => row.rowId))
  return rows.filter(
    (row) =>
      !idsAbove({ tree: treeOfPath(row.treePath) }).some((id) => ids.has(id)),
  )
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
