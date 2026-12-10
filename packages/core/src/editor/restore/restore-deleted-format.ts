import type { OrphanedDocumentRow } from '#cms/restore'
import type { TreeKind } from '#gql/graphql.js'

export function orphanLabel(row: OrphanedDocumentRow, untitled: string) {
  return row.lastKnownName?.trim() || row.lastKnownSlugPath || untitled
}

export const isFolder = (item: { nodeType?: string | null }) =>
  item.nodeType === 'folder'

/** Whether deleting the entry permanently can take others along: folders, and pages, which nest. */
export const holdsOthers = (
  tree: TreeKind,
  item: { nodeType?: string | null },
) => tree === 'document' || isFolder(item)
