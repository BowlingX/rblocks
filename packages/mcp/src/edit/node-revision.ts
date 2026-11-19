import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { StaticNode } from '@rblocks/core/cms/static'

import { NODE_TYPE_SLOT, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { serializeMetaFields } from '@rblocks/core/cms/static'
import { canonicalJson } from '@rblocks/core/utils/canonical-json'
import { serializeWithFragments } from '@rblocks/core/yjs'

import type { EditOp } from './ops.js'

const PROPLESS_TYPES = new Set<string>([NODE_TYPE_SLOT, NODE_TYPE_SYMBOL_REF])

/** cyrb53, synchronous so the batch check stays in one tick; it tells two states of a node apart and guards nothing else. */
function hash(text: string) {
  let high = 0xde_ad_be_ef
  let low = 0x41_c6_ce_57
  for (let index = 0; index < text.length; index++) {
    const code = text.codePointAt(index)!
    high = Math.imul(high ^ code, 2_654_435_761)
    low = Math.imul(low ^ code, 1_597_334_677)
  }
  high =
    Math.imul(high ^ (high >>> 16), 2_246_822_507) ^
    Math.imul(low ^ (low >>> 13), 3_266_489_909)
  low =
    Math.imul(low ^ (low >>> 16), 2_246_822_507) ^
    Math.imul(high ^ (high >>> 13), 3_266_489_909)
  return (4_294_967_296 * (2_097_151 & low) + (high >>> 0)).toString(36)
}

const revisionOf = (value: unknown) => hash(canonicalJson(value))

/** Equal on every peer for equal props, whatever order their keys were written in; null for a node that holds no props of its own. */
export const serializedNodeRevision = ({
  type,
  props,
}: Pick<StaticNode, 'type' | 'props'>) =>
  PROPLESS_TYPES.has(type) ? null : revisionOf(props)

/** Null for a node that is gone, too. */
export function nodeRevision(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
) {
  const type = doc.getNodeType(nodeId)
  if (!type) return null
  const props = doc.getNodeProps(nodeId)
  return serializedNodeRevision({
    type,
    props: props ? (serializeWithFragments(props) as StaticNode['props']) : {},
  })
}

/** Takes the metadata as a read serialized it. */
export const serializedMetadataRevision = revisionOf

export const metadataRevision = (doc: PageDocument<SchemaRegistry>) =>
  serializedMetadataRevision(serializeMetaFields(doc))

type RevisionOp = Extract<EditOp, { revision?: string | undefined }>

const passesRevision = (op: EditOp): op is RevisionOp & { revision: string } =>
  'revision' in op && op.revision !== undefined

/** Compares against the document as it was before the batch, so several ops on one node share the revision they read. */
export function staleRevisionProblem(
  doc: PageDocument<SchemaRegistry>,
  op: EditOp,
) {
  if (!passesRevision(op)) return null
  const onMetadata = op.op === 'set_document_meta'
  const current = onMetadata
    ? metadataRevision(doc)
    : nodeRevision(doc, op.node)
  if (current === null || current === op.revision) return null
  const subject = onMetadata ? 'The metadata' : `"${op.node}"`
  return `${subject} changed since it was read, so its \`revision\` no longer matches. Read it again and re-derive the edit.`
}

/** Only where an op passed a `revision`: any other write may sit on changes its author never read. */
export function nextRevisions(
  doc: PageDocument<SchemaRegistry>,
  ops: EditOp[],
) {
  const guarded = ops.filter((op) => passesRevision(op))
  const nodes = new Set(
    guarded.flatMap((op) => (op.op === 'set_document_meta' ? [] : [op.node])),
  )
  const revisions: Record<string, string> = {}
  for (const node of nodes) {
    const revision = nodeRevision(doc, node)
    if (revision !== null) revisions[node] = revision
  }
  const onMetadata = guarded.some((op) => op.op === 'set_document_meta')
  return {
    revisions,
    metadataRevision: onMetadata ? metadataRevision(doc) : undefined,
  }
}
