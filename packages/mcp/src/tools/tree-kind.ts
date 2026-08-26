import type { WorkspaceKind } from '@rblocks/core/app'

import { z } from 'zod'

export const TreeKindSchema = z
  .enum(['page', 'symbol', 'template'])
  .describe('Which tree the row belongs to. Defaults to pages.')

export type TreeKind = z.infer<typeof TreeKindSchema>

const TREE_KIND: Record<WorkspaceKind, TreeKind> = {
  document: 'page',
  symbol: 'symbol',
  template: 'template',
}

export function treeKindOf(kind: WorkspaceKind) {
  return TREE_KIND[kind]
}
