import { isRefAddress, parseRefAddress } from '@rblocks/core/cms'

import type { EditOp } from './ops.js'

export { isRefAddress, parseRefAddress as parseRefParent }

/** The fields of an op that address an existing node. */
export function nodeFields(op: EditOp) {
  switch (op.op) {
    case 'set_props':
    case 'set_node_name':
    case 'edit_richtext':
    case 'delete':
    case 'duplicate':
      return [{ field: 'node', value: op.node }]
    case 'move':
      return [
        { field: 'node', value: op.node },
        { field: 'target', value: op.target },
      ]
    default:
      return []
  }
}

function resolveRefNode(value: string, refs: ReadonlyMap<string, string>) {
  const parsed = parseRefAddress(value)
  return (parsed && !parsed.slot && refs.get(parsed.ref)) || value
}

function resolveRefParent(parent: string, refs: ReadonlyMap<string, string>) {
  const parsed = parseRefAddress(parent)
  const nodeId = parsed?.slot && refs.get(parsed.ref)
  return nodeId ? `${nodeId}:${parsed.slot}` : parent
}

/** The op with its `@<ref>` addresses swapped for the ids of the nodes this batch created so far. */
export function withRefs(op: EditOp, refs: ReadonlyMap<string, string>) {
  if (op.op === 'add_component' || op.op === 'add_symbol_ref') {
    return { ...op, parent: resolveRefParent(op.parent, refs) }
  }
  const resolved = nodeFields(op).map(({ field, value }) => [
    field,
    resolveRefNode(value, refs),
  ])
  return { ...op, ...Object.fromEntries(resolved) } as EditOp
}
