import type { OrphanedDocumentRow } from '#cms/restore'

export function orphanLabel(row: OrphanedDocumentRow, untitled: string) {
  return row.lastKnownName?.trim() || row.lastKnownSlugPath || untitled
}

export const isFolder = (item: { nodeType?: string | null }) =>
  item.nodeType === 'folder'
