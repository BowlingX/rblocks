import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import type { EditOp } from './ops.js'
import type { SymbolResolutions } from './resolve-symbols.js'
import type { RichTextEditTarget } from './richtext-edit.js'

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
  symbols: SymbolResolutions,
  richtext: ReadonlyMap<number, RichTextEditTarget>,
): string | null {
  switch (op.op) {
    case 'add_component': {
      return doc.addNode(op.parent, op.type, op.props ?? {})
    }
    case 'set_props': {
      for (const [path, value] of Object.entries(op.patch)) {
        doc.setNodeField(op.node, path, value)
      }
      return null
    }
    case 'edit_richtext': {
      // Pre-assembled from the live fragment; the diff-in-place write leaves unaddressed blocks without a single Yjs op.
      const target = richtext.get(index)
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
      // Pre-resolved: the id is the symbol's DOCUMENT id, proven readable before the room opened.
      const documentId = symbols.get(index)
      if (!documentId) return null
      return doc.addSymbolRef(op.parent, documentId, op.name)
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
