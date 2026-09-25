import { nextOrderIndex } from '#cms/tree-order'

import type { AddNodeOpts, OptimisticRowFields, TreeRowLike } from './types.js'

import { getSiblings } from './compute-drop-target.js'
import { computeSortPath } from './compute-sort-path.js'

type ComputeSlugPath<TRow> =
  | ((nodes: TRow[], parentId: string | null, slug: string) => string | null)
  | undefined

function leafFields<TRow extends TreeRowLike>(
  nodes: TRow[],
  parentId: string | null,
  slug: string,
  opts: AddNodeOpts | undefined,
  computeSlugPath: ComputeSlugPath<TRow>,
) {
  if (opts?.nodeType === 'folder') {
    return { type: null, documentId: null, slugPath: null }
  }
  return {
    type: opts?.type ?? null,
    documentId: opts?.documentId ?? null,
    slugPath: computeSlugPath?.(nodes, parentId, slug) ?? slug,
  }
}

export function optimisticAddFields<TRow extends TreeRowLike>(
  nodes: TRow[],
  parentId: string | null,
  slug: string,
  opts: AddNodeOpts | undefined,
  computeSlugPath: ComputeSlugPath<TRow>,
): Omit<OptimisticRowFields, 'rowId'> {
  const orderIndex = nextOrderIndex(getSiblings(nodes, parentId))
  return {
    parentId,
    slug,
    orderIndex,
    sortPath: computeSortPath(nodes, parentId, orderIndex),
    name: opts?.name ?? '',
    nodeType: opts?.nodeType ?? 'document',
    ...leafFields(nodes, parentId, slug, opts, computeSlugPath),
  }
}

export function optimisticMoveFields<TRow extends TreeRowLike>(
  nodes: TRow[],
  node: TreeRowLike,
  parentId: string | null,
  orderIndex: string,
  computeSlugPath: ComputeSlugPath<TRow>,
): OptimisticRowFields {
  const slug = node.slug ?? ''
  return {
    rowId: node.rowId,
    parentId,
    slug,
    orderIndex,
    sortPath: computeSortPath(nodes, parentId, orderIndex),
    name: node.name,
    nodeType: node.nodeType,
    slugPath: computeSlugPath?.(nodes, parentId, slug) ?? node.slug ?? null,
    type: node.type ?? null,
    documentId: node.documentId ?? null,
    icon: node.icon ?? null,
  }
}
