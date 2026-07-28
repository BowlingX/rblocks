import type { GraphQLClient } from '../graphql/client.js'

import { ResolvePageQuery } from '../graphql/operations.js'

/** What a `$link` stores: the document's own id, plus the slug snapshot URLs are built from. */
export interface LinkTarget {
  documentId: string
  slugPath: string
}

async function targetFor(
  gql: GraphQLClient,
  rowId: string,
): Promise<LinkTarget | null> {
  const data = await gql(ResolvePageQuery, { rowId })
  const node = data.documentTrees?.nodes?.[0]
  if (!node || !('documentId' in node)) return null
  if (!node.documentId || !node.slugPath) return null
  return { documentId: node.documentId, slugPath: node.slugPath }
}

/** Runs before the room opens, so an unreadable page is refused without touching the document. */
export async function fetchLinkTargets(
  gql: GraphQLClient,
  rowIds: string[],
): Promise<Map<string, LinkTarget>> {
  if (rowIds.length === 0) return new Map()

  const settled = await Promise.all(
    rowIds.map(async (rowId) => ({
      rowId,
      target: await targetFor(gql, rowId),
    })),
  )
  const byRowId = new Map<string, LinkTarget>()
  for (const { rowId, target } of settled) {
    if (target) byRowId.set(rowId, target)
  }
  return byRowId
}
