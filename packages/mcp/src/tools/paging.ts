import * as z from 'zod'

/** Cursor paging inputs shared by the list tools. */
export const PAGE_INPUT = {
  limit: z.number().int().min(1).max(100).default(25),
  cursor: z.string().optional().describe('`nextCursor` of the previous page.'),
}

interface Connection<Node> {
  nodes: readonly (Node | null)[]
  totalCount?: number
  pageInfo: { hasNextPage: boolean; endCursor?: string | null }
}

/** The connection arguments for `PAGE_INPUT`. */
export function pageArgs(input: {
  limit: number
  cursor?: string | undefined
}) {
  return { first: input.limit, after: input.cursor ?? null }
}

/** The non-null nodes of a connection, mapped. */
export function mapNodes<Node, Item>(
  nodes: readonly (Node | null)[] | null | undefined,
  toItem: (node: Node) => Item,
) {
  return (nodes ?? []).flatMap((node) => (node ? [toItem(node)] : []))
}

/** One page of a connection: its mapped nodes, the total, and the next page's cursor (null on the last one). */
export function pageOf<Node, Item>(
  connection: Connection<Node> | null | undefined,
  toItem: (node: Node) => Item,
) {
  const pageInfo = connection?.pageInfo
  return {
    items: mapNodes(connection?.nodes, toItem),
    totalCount: connection?.totalCount ?? 0,
    nextCursor: pageInfo?.hasNextPage ? (pageInfo.endCursor ?? null) : null,
  }
}
