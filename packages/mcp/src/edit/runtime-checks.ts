import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { NODE_TYPE_SLOT, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'

import type { RuntimeCheckContext } from './check-context.js'
import type { EditOp } from './ops.js'
import type { SymbolResolutions } from './resolve-symbols.js'
import type { OpProblem } from './static-checks.js'

import { problems } from './check-context.js'
import { metaProblems } from './meta-checks.js'
import { movePlacementProblem } from './move-placement.js'
import { createPropsProblems, propProblems } from './props-checks.js'
import { isRefAddress } from './refs.js'

const ROOT = 'root'

function nodeMustExist(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  index: number,
  op: string,
): OpProblem[] {
  if (doc.getNodeType(nodeId)) return []
  return problems(
    index,
    op,
    `No node "${nodeId}" in this document. Call get_document for its current node ids.`,
  )
}

function dropProblems(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'add_component' | 'add_symbol_ref' }>,
  index: number,
): OpProblem[] {
  // Root isn't a node in `values`, so canDropType throws if asked about it; a ref names a slot
  // this batch has yet to create, and refProblems already proved it accepts this child.
  if (op.parent === ROOT || isRefAddress(op.parent)) return []

  if (doc.getNodeType(op.parent) !== NODE_TYPE_SLOT) {
    return problems(
      index,
      op.op,
      `"${op.parent}" is not a slot in this document. Slots exist only once their component does; get_document lists the current ids.`,
    )
  }

  const symbolRef = op.op === 'add_symbol_ref'
  const childType = symbolRef ? NODE_TYPE_SYMBOL_REF : op.type
  if (doc.canDropType(childType, op.parent, 'inside')) return []
  return problems(
    index,
    op.op,
    symbolRef
      ? `This slot does not accept symbol references. A slot that restricts its children must list "${NODE_TYPE_SYMBOL_REF}" in allowedTypes.`
      : `"${childType}" is not an allowed child of "${op.parent}". Check the slot's allowedTypes with describe_component.`,
  )
}

function symbolRefProblems(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'add_symbol_ref' }>,
  index: number,
  symbols: SymbolResolutions,
): OpProblem[] {
  const documentId = symbols.get(index)
  if (!documentId) return []
  if (documentId === doc.documentId) {
    return problems(index, op.op, 'A symbol cannot reference itself.')
  }
  return dropProblems(doc, op, index)
}

function moveProblems(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'move' }>,
  index: number,
  ctx: RuntimeCheckContext,
): OpProblem[] {
  const nodeType = doc.getNodeType(op.node)
  if (!nodeType) return nodeMustExist(doc, op.node, index, op.op)
  if (op.target === ROOT) {
    return problems(
      index,
      op.op,
      'The document root cannot be a move target. Position the node `before` or `after` a top-level node instead.',
    )
  }
  if (!doc.getNodeType(op.target)) {
    return problems(
      index,
      op.op,
      `No node "${op.target}" in this document. Call get_document for its current node ids.`,
    )
  }

  const placement = movePlacementProblem(doc, ctx.schemaRegistry, op, nodeType)
  return placement ? problems(index, op.op, placement) : []
}

/**
 * Runs after sync and before the transaction opens: `Y.transact` does not roll back, so an op
 * that throws halfway leaves the document partly edited.
 */
export function runtimeOpProblems(
  doc: PageDocument<SchemaRegistry>,
  ops: EditOp[],
  ctx: RuntimeCheckContext,
): OpProblem[] {
  return ops.flatMap((op, index) => {
    switch (op.op) {
      case 'add_component':
        return [
          ...dropProblems(doc, op, index),
          ...createPropsProblems(op, index, ctx),
        ]
      case 'add_symbol_ref':
        return symbolRefProblems(doc, op, index, ctx.symbols)
      case 'set_props':
        return propProblems(doc, op, index, ctx)
      case 'set_document_meta':
        return metaProblems(doc, op, index, ctx)
      case 'set_node_name':
      case 'delete':
      case 'duplicate':
        return nodeMustExist(doc, op.node, index, op.op)
      case 'move':
        return moveProblems(doc, op, index, ctx)
      // edit_richtext is deliberately absent: prepareRichTextEdits checks it.
      default:
        return []
    }
  })
}
