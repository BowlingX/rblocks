import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { DefaultSlotChild } from '@rblocks/core/schema'

import type { EditOp } from './ops.js'
import type { SymbolResolutions } from './resolve-symbols.js'
import type { RichTextEditTarget } from './richtext-edit.js'

import { resolveRefParent } from './refs.js'

export interface ApplyContext {
  symbols: SymbolResolutions
  richtext: ReadonlyMap<number, RichTextEditTarget>
  /** Ref alias to created node id. The batch runner fills it as it goes, so a later op sees an earlier op's node. */
  refs: ReadonlyMap<string, string>
}

/**
 * Core resolves the override wholesale — naming any slot drops the schema's
 * seeding for all of them — so a per-slot opt-out has to hand it the full map.
 */
function seedOverride(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'add_component' }>,
): Record<string, DefaultSlotChild[]> | undefined {
  const seed = op.seedDefaultSlots
  if (seed === undefined || seed === true) return undefined
  if (seed === false) return {}
  return {
    ...doc.registry[op.type]?.defaultSlots,
    ...Object.fromEntries(seed.map((name) => [name, []])),
  } as Record<string, DefaultSlotChild[]>
}

function addComponent(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'add_component' }>,
  ctx: ApplyContext,
): string | null {
  const parent = resolveRefParent(op.parent, ctx.refs)
  if (!parent) return null
  return doc.addNode(parent, op.type, op.props ?? {}, seedOverride(doc, op))
}

function addSymbolRef(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'add_symbol_ref' }>,
  index: number,
  ctx: ApplyContext,
): string | null {
  // Pre-resolved: the id is the symbol's DOCUMENT id, proven readable before the room opened.
  const documentId = ctx.symbols.get(index)
  if (!documentId) return null
  const parent = resolveRefParent(op.parent, ctx.refs)
  if (!parent) return null
  return doc.addSymbolRef(parent, documentId, op.name)
}

/**
 * Applies pre-validated ops, returning the id of any node the op created so a
 * caller can report it without a second read.
 *
 * `updateNode` is never used here: it writes raw JavaScript straight into the
 * props map, skipping the proxy's conversion. That turns a keyed list
 * container into a plain array — losing the item ids richtext field paths are
 * keyed by — and replaces a live Y.XmlFragment with a plain object, killing
 * inline editing of that field.
 */
export function applyOp(
  doc: PageDocument<SchemaRegistry>,
  op: EditOp,
  index: number,
  ctx: ApplyContext,
): string | null {
  switch (op.op) {
    case 'add_component': {
      return addComponent(doc, op, ctx)
    }
    case 'set_props': {
      for (const [path, value] of Object.entries(op.patch)) {
        doc.setNodeField(op.node, path, value)
      }
      return null
    }
    case 'edit_richtext': {
      // Pre-assembled from the live fragment; the diff-in-place write leaves unaddressed blocks without a single Yjs op.
      const target = ctx.richtext.get(index)
      if (target) doc.setNodeField(op.node, op.path, target.json)
      return null
    }
    case 'set_node_name': {
      doc.setNodeName(op.node, op.name)
      return null
    }
    case 'move': {
      doc.moveNodeRelativeTo(op.node, op.target, op.position, op.slot)
      return null
    }
    case 'delete': {
      doc.deleteNode(op.node)
      return null
    }
    case 'duplicate': {
      doc.duplicateNode(op.node)
      return null
    }
    case 'add_symbol_ref': {
      return addSymbolRef(doc, op, index, ctx)
    }
    case 'set_document_meta': {
      const fields = doc.getMetaFieldsProxy() as Record<string, unknown>
      for (const [key, value] of Object.entries(op.patch)) {
        fields[key] = value
      }
      return null
    }
  }
}
