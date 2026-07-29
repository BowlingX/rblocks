import { describe, expect, it } from 'vitest'

import type { EditOp } from './ops.js'

import { editingTargetsOf } from './editing-targets.js'

const APPEND = {
  action: 'append' as const,
  content: { type: 'paragraph' },
}

describe('editingTargetsOf', () => {
  it('maps node ops to whole-node targets', () => {
    const ops: EditOp[] = [
      { op: 'set_props', node: 'n1', patch: { title: 'x' } },
      { op: 'set_node_name', node: 'n2', name: 'X' },
      { op: 'move', node: 'n3', target: 'root', position: 'inside' },
      { op: 'delete', node: 'n4' },
      { op: 'duplicate', node: 'n5' },
    ]
    expect(editingTargetsOf(ops)).toEqual([
      { node: 'n1' },
      { node: 'n2' },
      { node: 'n3' },
      { node: 'n4' },
      { node: 'n5' },
    ])
  })

  it('maps edit_richtext to a field target', () => {
    const ops: EditOp[] = [
      {
        op: 'edit_richtext',
        node: 'n1',
        path: 'items.0.body',
        edits: [APPEND],
      },
    ]
    expect(editingTargetsOf(ops)).toEqual([
      { node: 'n1', path: 'items.0.body' },
    ])
  })

  it('marks the slot-owning parent for creating ops', () => {
    const ops: EditOp[] = [
      { op: 'add_component', parent: 'n1:content', type: 'card' },
      { op: 'add_symbol_ref', parent: 'n2:slot', symbol: 's1' },
    ]
    expect(editingTargetsOf(ops)).toEqual([{ node: 'n1' }, { node: 'n2' }])
  })

  it('yields nothing for root parents, ref parents and document metadata', () => {
    // A ref names a node this batch has yet to create; the post-apply `extend`
    // marks it, and publishing "@s" would be a node id nobody can resolve.
    const ops: EditOp[] = [
      { op: 'add_component', parent: 'root', type: 'card' },
      { op: 'add_component', parent: '@s:slides', type: 'card' },
      { op: 'set_document_meta', patch: { title: 'x' } },
    ]
    expect(editingTargetsOf(ops)).toEqual([])
  })

  it('lets a whole-node target subsume a field target on the same node', () => {
    const ops: EditOp[] = [
      { op: 'edit_richtext', node: 'n1', path: 'body', edits: [APPEND] },
      { op: 'set_props', node: 'n1', patch: { title: 'x' } },
    ]
    expect(editingTargetsOf(ops)).toEqual([{ node: 'n1' }])
  })
})
