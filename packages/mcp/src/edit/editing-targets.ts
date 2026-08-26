import { normalizeEditingTargets } from '@rblocks/core/sync/awareness'

import type { EditOp } from './ops.js'

import { isRefAddress } from './refs.js'

function parentNodeOf(parent: string) {
  if (parent === 'root' || isRefAddress(parent)) return null
  const [nodeId] = parent.split(':')
  return nodeId && nodeId !== 'root' ? nodeId : null
}

/** Nodes created at root, under a ref, or by `duplicate` have no id yet; the post-apply `extend` covers them. */
function parentClaim(parent: string) {
  const node = parentNodeOf(parent)
  return node ? { node } : null
}

/** What each op claims for the editing marker; a new op kind must declare itself here. */
const CLAIM = {
  set_props: 'node',
  set_node_name: 'node',
  move: 'node',
  delete: 'node',
  duplicate: 'node',
  edit_richtext: 'field',
  add_component: 'parent',
  add_symbol_ref: 'parent',
  set_document_meta: null,
} as const satisfies Record<EditOp['op'], 'node' | 'field' | 'parent' | null>

function targetOf(op: EditOp) {
  switch (CLAIM[op.op]) {
    case 'field':
      return op.op === 'edit_richtext' ? { node: op.node, path: op.path } : null
    case 'parent':
      return 'parent' in op ? parentClaim(op.parent) : null
    case 'node':
      return 'node' in op ? { node: op.node } : null
    default:
      return null
  }
}

export function editingTargetsOf(ops: EditOp[]) {
  return normalizeEditingTargets(
    ops.map((op) => targetOf(op)).filter((target) => target !== null),
  )
}
