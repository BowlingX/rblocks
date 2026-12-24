export interface CreatedNode {
  /** Row id of the tree node, the id its route takes. */
  rowId: string
  documentId: string
}

interface CreatePayload {
  documentId: string
  result?: unknown
}

/** Reads the ids of a new node; throws when the server did not return its row. */
export function createdNode(
  payload: CreatePayload | null | undefined,
): CreatedNode {
  const row = payload?.result as { rowId: string } | null | undefined
  if (!payload || !row) throw new Error('The created node was not returned')
  return { rowId: row.rowId, documentId: payload.documentId }
}
