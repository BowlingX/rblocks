import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { DefaultSlotChild } from '@rblocks/core/schema'

import type { EditOp } from './ops.js'
import type { SymbolResolutions } from './resolve-symbols.js'
import type { RichTextEditTarget } from './richtext-edit.js'

import { isRefAddress } from './refs.js'

export interface ApplyContext {
  symbols: SymbolResolutions
  richtext: ReadonlyMap<number, RichTextEditTarget>
}

/**
 * Core resolves the override wholesale (naming any slot drops the schema's seeding for
 * all of them), so a per-slot opt-out has to hand it the full map.
 */
function seedOverride(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'add_component' }>,
) {
  const seed = op.seedDefaultSlots
  if (seed === undefined || seed === true) return
  if (seed === false) return {}
  return {
    ...doc.registry[op.type]?.defaultSlots,
    ...Object.fromEntries(seed.map((name) => [name, []])),
  } as Record<string, DefaultSlotChild[]>
}

function addComponent(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'add_component' }>,
) {
  if (isRefAddress(op.parent)) return null
  return doc.addNode(op.parent, op.type, op.props ?? {}, seedOverride(doc, op))
}

function addSymbolRef(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'add_symbol_ref' }>,
  index: number,
  ctx: ApplyContext,
) {
  // Pre-resolved: the id is the symbol's DOCUMENT id, proven readable before the room opened.
  const documentId = ctx.symbols.get(index)
  if (!documentId || isRefAddress(op.parent)) return null
  return doc.addSymbolRef(op.parent, documentId, op.name)
}

/**
 * Never uses `updateNode`: it writes raw JavaScript into the props map, turning a keyed list
 * into a plain array (losing item ids) and a live Y.XmlFragment into a plain object.
 */
export function applyOp(
  doc: PageDocument<SchemaRegistry>,
  op: EditOp,
  index: number,
  ctx: ApplyContext,
) {
  switch (op.op) {
    case 'add_component': {
      return addComponent(doc, op)
    }
    case 'set_props': {
      for (const [path, value] of Object.entries(op.patch)) {
        doc.setNodeField(op.node, path, value)
      }
      return null
    }
    case 'edit_richtext': {
      // Assembled from the batch copy, whose fragment matches this one, so the diff-in-place write emits no Yjs op for unaddressed blocks.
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
      return doc.duplicateNode(op.node)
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
