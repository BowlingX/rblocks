import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { NODE_TYPE_SLOT, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'

import type { EditOp } from './ops.js'

type MoveOp = Extract<EditOp, { op: 'move' }>

function landingProblem(
  doc: PageDocument<SchemaRegistry>,
  op: MoveOp,
  nodeType: string,
  parentId: string,
): string | null {
  if (
    op.node === parentId ||
    doc.tree.getAllDescendants(op.node).includes(parentId)
  ) {
    return `"${op.node}" cannot be moved into itself or into its own subtree.`
  }
  if (doc.canDropType(nodeType, op.target, op.position, op.slot)) return null
  return `"${nodeType}" is not an allowed child of "${parentId}". Check the slot's allowedTypes with describe_component.`
}

/**
 * Mirrors `moveNodeRelativeTo`'s resolution without throwing. That function
 * throws for a missing slot, a component with no slots, or a node moved into
 * its own subtree — and it runs inside the batch transaction, which
 * `Y.transact` cannot roll back, so every op before the throw would commit.
 */
export function movePlacementProblem(
  doc: PageDocument<SchemaRegistry>,
  registry: SchemaRegistry,
  op: MoveOp,
  nodeType: string,
): string | null {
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
