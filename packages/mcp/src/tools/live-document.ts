import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { StaticNode } from '@rblocks/core/cms/static'

import {
  serializeDocument,
  serializeMetaFields,
  serializeNode,
} from '@rblocks/core/cms/static'
import * as z from 'zod'

import {
  serializedMetadataRevision,
  serializedNodeRevision,
} from '#edit/node-revision.js'

import { staticNodeFields, StaticNodeSchema } from './static-content.js'

export const LIVE_CONTENT_NOTE =
  'with the node ids edit_document addresses; a slot is `${nodeId}:${slotName}`.'

export const ITEM_ID_NOTE =
  'A list item carries an `__id`: keep it when writing the list back so it stays the same item; a new item has none.'

export const METADATA_NOTE = '`metadata` is null until something writes it.'

const NamesSchema = z
  .record(z.string(), z.string())
  .optional()
  .describe('Editor-facing node names, by node id.')

export const LiveFieldsSchema = z.object({
  content: z.object({ root: z.array(StaticNodeSchema) }).nullish(),
  metadata: z
    .record(z.string(), z.unknown())
    .nullish()
    .describe('Null until something writes it. Absent when `assembled`.'),
  metadataRevision: z
    .string()
    .optional()
    .describe(
      'Changes whenever the metadata does; pass it as `revision` on set_document_meta. Absent where the document has no type, so no metadata to write.',
    ),
  names: NamesSchema,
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

const namesField = (names: Record<string, string>) =>
  Object.keys(names).length > 0 ? { names } : {}

export function readLiveFields(doc: PageDocument<SchemaRegistry>) {
  const content = serializeDocument(doc)
  const metadata = serializeMetaFields(doc)
  return {
    content,
    metadata,
    ...(doc.getDocType()
      ? { metadataRevision: serializedMetadataRevision(metadata) }
      : {}),
    ...namesField(collectNames(doc, content.root)),
  }
}

export function nodesDescription(source: string, documentRead: string) {
  return [
    `Read single nodes of ${source} live from the editing session, each with`,
    `its subtree as ${documentRead} nests it, at a fraction of its cost: the`,
    'read to make right before an edit. A slot id reads the slot with its',
    'children.',
  ].join(' ')
}

const MAX_NODES_PER_READ = 50

export const NodeIdsSchema = z
  .array(z.string())
  .min(1)
  .max(MAX_NODES_PER_READ)
  .describe(
    'Node or slot ids, from a document read or the `created` ids an edit returns.',
  )

interface LiveNode extends Omit<StaticNode, 'children'> {
  revision?: string
  children: LiveNode[]
}

const liveNodeFields = {
  ...staticNodeFields,
  revision: z
    .string()
    .optional()
    .describe(
      "Changes whenever the node's props do; pass it as `revision` on set_props or edit_richtext. Every component carries one; a slot or symbol reference holds no props.",
    ),
}

const LiveNodeSchema: z.ZodType<LiveNode, LiveNode> = z.lazy(() =>
  z.object({ ...liveNodeFields, children: z.array(LiveNodeSchema) }),
)

export const LiveNodesSchema = z.object({
  nodes: z.array(
    z.object({
      ...liveNodeFields,
      children: z.array(LiveNodeSchema),
      parent: z
        .string()
        .nullable()
        .describe('The slot or node holding it; null at the document root.'),
    }),
  ),
  names: NamesSchema,
  missing: z
    .array(z.string())
    .optional()
    .describe(
      'Requested ids the document does not hold, such as deleted ones.',
    ),
})

function parentOf(doc: PageDocument<SchemaRegistry>, nodeId: string) {
  const parent = doc.tree.getNodeParentFromKey(nodeId)
  return parent === doc.tree.getRootId() ? null : parent
}

function withRevisions(node: StaticNode): LiveNode {
  const revision = serializedNodeRevision(node)
  return {
    ...node,
    ...(revision === null ? {} : { revision }),
    children: node.children.map((child) => withRevisions(child)),
  }
}

/** Each node with its subtree, as the whole-document read nests it. */
export function readLiveNodes(
  doc: PageDocument<SchemaRegistry>,
  ids: readonly string[],
) {
  const requested = new Set(ids)
  const nodes = [...requested].flatMap((id) => {
    const node = serializeNode(doc, id)
    return node ? [{ ...withRevisions(node), parent: parentOf(doc, id) }] : []
  })
  const missing = requested.difference(new Set(nodes.map((node) => node.id)))
  return {
    nodes,
    ...namesField(collectNames(doc, nodes)),
    ...(missing.size > 0 ? { missing: [...missing] } : {}),
  }
}
