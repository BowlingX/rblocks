import type { EditingTarget } from '@rblocks/core/sync/awareness'

import { normalizeEditingTargets } from '@rblocks/core/sync/awareness'

import type { EditOp } from './ops.js'

import { isRefAddress } from './refs.js'

function parentNodeOf(parent: string): string | null {
  if (parent === 'root' || isRefAddress(parent)) return null
  const [nodeId] = parent.split(':')
  return nodeId && nodeId !== 'root' ? nodeId : null
}

/** Nodes created at root, under a ref parent, or by `duplicate` have no id yet; the post-apply `extend` covers the created ones. */
function targetOf(op: EditOp): EditingTarget | null {
  switch (op.op) {
    case 'set_props':
    case 'set_node_name':
    case 'move':
    case 'delete':
    case 'duplicate': {
      return { node: op.node }
    }
    case 'edit_richtext': {
      return { node: op.node, path: op.path }
    }
    case 'add_component':
    case 'add_symbol_ref': {
      const node = parentNodeOf(op.parent)
      return node ? { node } : null
    }
    case 'set_document_meta': {
      return null
    }
  }
}

export function editingTargetsOf(ops: EditOp[]): EditingTarget[] {
  return normalizeEditingTargets(
    ops
      .map((op) => targetOf(op))
      .filter((target): target is EditingTarget => target !== null),
  )
}
