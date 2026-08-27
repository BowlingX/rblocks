import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { StaticDocument, StaticNode } from '@rblocks/core/cms/static'

import { serializeDocument } from '@rblocks/core/cms/static'
import { serializeWithFragments } from '@rblocks/core/yjs'
import { z } from 'zod'

export const LIVE_CONTENT_NOTE =
  'with the node ids edit_document addresses; a slot is `${nodeId}:${slotName}`.'

export const METADATA_NOTE = '`metadata` is null until something writes it.'

export interface LiveReadResult {
  content: StaticDocument
  /** Null until something writes metadata; document types carry the defaults. */
  metadata: Record<string, unknown> | null
  /** Editor-facing node names, by node id. Only nodes that carry one appear. */
  names: Record<string, string>
}

const StaticNodeSchema: z.ZodType<StaticNode, StaticNode> = z.lazy(() =>
  z.object({
    id: z
      .string()
      .describe('The id edit_document addresses; a slot is `id:slotName`.'),
    type: z.string(),
    props: z.record(z.string(), z.unknown()),
    slotName: z.string().optional(),
    symbolId: z.string().optional(),
    children: z.array(StaticNodeSchema),
  }),
)

export const LiveFieldsSchema = z.object({
  content: z.object({ root: z.array(StaticNodeSchema) }).nullish(),
  metadata: z
    .record(z.string(), z.unknown())
    .nullish()
    .describe('Null until something writes it. Absent when `assembled`.'),
  names: z
    .record(z.string(), z.string())
    .optional()
    .describe('Editor-facing node names, by node id.'),
})

/** Names live in each node's Yjs `meta`, which the published projection drops. */
function collectNames(
  doc: PageDocument<SchemaRegistry>,
  nodes: readonly StaticNode[],
  into: Record<string, string> = {},
) {
  for (const node of nodes) {
    const name = doc.getNodeName(node.id)
    if (name) into[node.id] = name
    collectNames(doc, node.children, into)
  }
  return into
}

function readMetadata(doc: PageDocument<SchemaRegistry>) {
  if (!doc.getMetaFields()) return null
  return serializeWithFragments(doc.getMetaFieldsProxy()) as Record<
    string,
    unknown
  >
}

export function readLiveFields(doc: PageDocument<SchemaRegistry>) {
  const content = serializeDocument(doc)
  return {
    content,
    metadata: readMetadata(doc),
    names: collectNames(doc, content.root),
  }
}

export function liveFieldsOf(live: LiveReadResult) {
  return {
    content: live.content,
    metadata: live.metadata,
    ...(Object.keys(live.names).length > 0 ? { names: live.names } : {}),
  }
}
