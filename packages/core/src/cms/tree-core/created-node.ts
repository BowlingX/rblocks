export interface CreatedNode {
  /** Row id of the tree node, the id its route takes. */
  rowId: string
  documentId: string
}

interface CreatePayload {
  id: string
  documentId: string
}

export function createdNode(
  payload: CreatePayload | null | undefined,
): CreatedNode {
  if (!payload) throw new Error('The created node was not returned')
  return { rowId: payload.id, documentId: payload.documentId }
}
