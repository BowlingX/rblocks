import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { NODE_TYPE_SLOT, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'

import type { EditOp } from './ops.js'

type MoveOp = Extract<EditOp, { op: 'move' }>

export function disallowedChildMessage(parentId: string, childType: string) {
  const symbolRef = childType === NODE_TYPE_SYMBOL_REF
  if (parentId === 'root') {
    return symbolRef
      ? `This document type does not accept symbol references at its root. A root that restricts its children must list "${NODE_TYPE_SYMBOL_REF}" in the document type's allowedTypes.`
      : `"${childType}" is not an allowed root child of this document type. list_document_types shows each type's root allowedTypes.`
  }
  return symbolRef
    ? `This slot does not accept symbol references. A slot that restricts its children must list "${NODE_TYPE_SYMBOL_REF}" in allowedTypes.`
    : `"${childType}" is not an allowed child of "${parentId}". Check the slot's allowedTypes with describe_component.`
}

function landingProblem(
  doc: PageDocument<SchemaRegistry>,
  op: MoveOp,
  nodeType: string,
  parentId: string,
) {
  if (
    op.node === parentId ||
    doc.tree.getAllDescendants(op.node).includes(parentId)
  ) {
    return `"${op.node}" cannot be moved into itself or into its own subtree.`
  }
  if (doc.canDropType(nodeType, op.target, op.position, op.slot)) return null
  return disallowedChildMessage(parentId, nodeType)
}

/**
 * Mirrors `moveNodeRelativeTo`'s resolution without throwing: it throws inside the batch
 * transaction, which `Y.transact` cannot roll back, so every op before the throw would commit.
 */
export function movePlacementProblem(
  doc: PageDocument<SchemaRegistry>,
  registry: SchemaRegistry,
  op: MoveOp,
  nodeType: string,
) {
  if (op.position !== 'inside') {
    const parentId = doc.tree.getNodeParentFromKey(op.target)
    if (!parentId) {
      return `"${op.target}" has no parent, so nothing can be placed next to it.`
    }
    return landingProblem(doc, op, nodeType, parentId)
  }

  const targetType = doc.getNodeType(op.target)
  if (targetType === NODE_TYPE_SLOT) {
    if (op.slot) {
      return `"${op.target}" is already a slot id, so \`slot\` must be omitted.`
    }
    return landingProblem(doc, op, nodeType, op.target)
  }
  if (targetType === NODE_TYPE_SYMBOL_REF) {
    return 'A symbol reference holds no children of its own. Edit the symbol it points at instead.'
  }

  const slots = Object.keys(registry[targetType!]?.slots ?? {})
  if (slots.length === 0) {
    return `"${targetType}" declares no slots, so it cannot hold children. Use \`before\` or \`after\` against one of its siblings instead.`
  }
  if (op.slot && !slots.includes(op.slot)) {
    return `"${targetType}" has no slot "${op.slot}". Its slots are: ${slots.join(', ')}.`
  }
  return landingProblem(
    doc,
    op,
    nodeType,
    `${op.target}:${op.slot ?? slots[0]}`,
  )
}
