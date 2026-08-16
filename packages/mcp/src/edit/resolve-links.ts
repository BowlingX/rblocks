import { isLinkValue, linkMarker } from '@rblocks/core/fields'
import { LINK_MARK_NAME } from '@rblocks/core/tiptap/schema'
import { z } from 'zod'

import type { GraphQLClient } from '../graphql/client.js'
import type { JsonNode } from './pm-json.js'

import { ResolveLinkTargetsQuery } from '../graphql/operations.js'
import { walkRichText } from './pm-json.js'

const ROW_ID = z.uuid()

/** What a `$link` stores: the document's own id, plus the slug snapshot URLs are built from. */
export interface ResolvedLink {
  documentId: string
  slugPath: string
}

export function unknownPageRowMessage(id: string) {
  return `no page for row "${id}". find_documents reports the \`rowId\` to write here — the \`id\` inside a stored $link is the document's own id, which is not a row id`
}

/** Null unless this is a document link still carrying an authored row id. */
function unresolvedDocumentAttrs(node: JsonNode) {
  if (node.type !== LINK_MARK_NAME || node.attrs?.['kind'] !== 'document') {
    return null
  }
  return isLinkValue(node.attrs['document']) ? null : node.attrs
}

function rowIdOf(attrs: Record<string, unknown>) {
  const value = attrs['document']
  return typeof value === 'string' ? value.trim() || null : null
}

/** Non-uuids are dropped: the query declares `UUID!`, so one would reject the whole batch. */
export function embeddedLinkRowIds(value: unknown) {
  const ids = new Set<string>()
  walkRichText(value, (node) => {
    const attrs = unresolvedDocumentAttrs(node)
    const rowId = attrs && rowIdOf(attrs)
    if (rowId && ROW_ID.safeParse(rowId).success) ids.add(rowId)
  })
  return [...ids]
}

/** Rewrites each authored row id into the `$link` marker the field stores. */
export function applyLinkResolutions(
  value: unknown,
  links: Map<string, ResolvedLink>,
) {
  const problems: string[] = []
  walkRichText(value, (node) => {
    const attrs = unresolvedDocumentAttrs(node)
    if (!attrs) return
    const rowId = rowIdOf(attrs)
    if (!rowId) {
      problems.push(
        'a document link carries no page row id — write the `rowId` find_documents reports',
      )
      return
    }
    const target = links.get(rowId)
    if (!target) {
      problems.push(unknownPageRowMessage(rowId))
      return
    }
    attrs['document'] = linkMarker(target.documentId, target.slugPath)
  })
  return problems
}

/** The batch field's own ceiling; more rows than this go out as further chunks. */
const CHUNK = 100

/** Runs before the room opens, so an unreadable page is refused without touching the document. */
export async function fetchLinkTargets(gql: GraphQLClient, rowIds: string[]) {
  const byRowId = new Map<string, ResolvedLink>()
  if (rowIds.length === 0) return byRowId

  const chunks: string[][] = []
  for (let at = 0; at < rowIds.length; at += CHUNK) {
    chunks.push(rowIds.slice(at, at + CHUNK))
  }
  const settled = await Promise.all(
    chunks.map((ids) => gql(ResolveLinkTargetsQuery, { ids })),
  )
  for (const data of settled) {
    for (const node of data.documentLinkTargets?.nodes ?? []) {
      if (!node || !('documentId' in node)) continue
      if (!node.documentId || !node.slugPath) continue
      byRowId.set(node.rowId, {
        documentId: node.documentId,
        slugPath: node.slugPath,
      })
    }
  }
  return byRowId
}
