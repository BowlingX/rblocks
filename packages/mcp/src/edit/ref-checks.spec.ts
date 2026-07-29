import { describe, expect, it } from 'vitest'

import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { EditOp } from './ops.js'

import { refProblems } from './ref-checks.js'

const components: ComponentDescriptor[] = [
  {
    type: 'slider',
    propsSchema: {},
    slots: [
      { name: 'slides', allowedTypes: ['hero'] },
      { name: 'footer', allowedTypes: [] },
    ],
    externalFields: [],
    richText: [],
    references: [],
  },
  {
    type: 'hero',
    propsSchema: {},
    slots: [{ name: 'actions', allowedTypes: [] }],
    externalFields: [],
    richText: [],
    references: [],
  },
  {
    type: 'card',
    propsSchema: {},
    slots: [],
    externalFields: [],
    richText: [],
    references: [],
  },
]

function check(...ops: EditOp[]) {
  return refProblems(ops, components)
}

const slider: EditOp = {
  op: 'add_component',
  parent: 'root',
  type: 'slider',
  ref: 's',
}

describe('refProblems', () => {
  it('accepts a child addressed at a ref an earlier op defines', () => {
    expect(
      check(slider, {
        op: 'add_component',
        parent: '@s:slides',
        type: 'hero',
      }),
    ).toEqual([])
  })

  it('accepts a ref chained through a node created under another ref', () => {
    expect(
      check(
        slider,
        { op: 'add_component', parent: '@s:slides', type: 'hero', ref: 'h' },
        { op: 'add_component', parent: '@h:actions', type: 'card' },
      ),
    ).toEqual([])
  })

  it('accepts a ref that no op uses', () => {
    expect(check(slider)).toEqual([])
  })

  it('reports a ref no op defines', () => {
    const [problem] = check({
      op: 'add_component',
      parent: '@s:slides',
      type: 'hero',
    })
    expect(problem?.message).toContain('No op in this batch defines ref "s"')
  })

  it('names the refs that are defined when one is misspelled', () => {
    const [problem] = check(slider, {
      op: 'add_component',
      parent: '@sl:slides',
      type: 'hero',
    })
    expect(problem?.message).toContain('Refs defined here: s.')
  })

  it('reports a ref defined by a later op', () => {
    const [problem] = check(
      { op: 'add_component', parent: '@s:slides', type: 'hero' },
      slider,
    )
    expect(problem?.message).toContain('defined by ops[1], which runs after')
  })

  it('reports an op that addresses the ref it defines itself', () => {
    const [problem] = check({
      op: 'add_component',
      parent: '@s:slides',
      type: 'slider',
      ref: 's',
    })
    expect(problem?.message).toContain('the ref this very op defines')
  })

  it('reports a ref defined twice', () => {
    const [problem] = check(slider, {
      op: 'add_component',
      parent: 'root',
      type: 'slider',
      ref: 's',
    })
    expect(problem?.message).toContain('ops[0] already defines ref "s"')
  })

  it('reports a ref address that names no slot', () => {
    const [problem] = check(slider, {
      op: 'add_component',
      parent: '@s',
      type: 'hero',
    })
    expect(problem?.message).toContain('names a ref but no slot')
  })

  it('reports a ref address that names no ref', () => {
    const [problem] = check(slider, {
      op: 'add_component',
      parent: '@:slides',
      type: 'hero',
    })
    expect(problem?.message).toContain('names no ref')
  })

  it('reports a slot the referenced type does not declare', () => {
    const [problem] = check(slider, {
      op: 'add_component',
      parent: '@s:items',
      type: 'hero',
    })
    expect(problem?.message).toContain('"slider" has no slot "items"')
    expect(problem?.message).toContain('slides, footer')
  })

  it('reports a referenced type that declares no slots at all', () => {
    const [problem] = check(
      { op: 'add_component', parent: 'root', type: 'card', ref: 'c' },
      { op: 'add_component', parent: '@c:children', type: 'hero' },
    )
    expect(problem?.message).toContain('declares no slots')
  })

  it('reports a child type the slot does not allow', () => {
    // The slot does not exist yet, so canDropType cannot answer — this static
    // check is the only thing between the batch and a throw inside the transact.
    const [problem] = check(slider, {
      op: 'add_component',
      parent: '@s:slides',
      type: 'card',
    })
    expect(problem?.message).toContain('not an allowed child of slot "slides"')
    expect(problem?.message).toContain('Allowed types: hero.')
  })

  it('accepts any child type in a slot that restricts none', () => {
    expect(
      check(slider, {
        op: 'add_component',
        parent: '@s:footer',
        type: 'card',
      }),
    ).toEqual([])
  })

  it('reports a symbol reference into a slot that restricts its children', () => {
    const [problem] = check(slider, {
      op: 'add_symbol_ref',
      parent: '@s:slides',
      symbol: 'row-1',
    })
    expect(problem?.message).toContain('does not accept symbol references')
  })

  it('accepts a symbol reference into an unrestricted slot', () => {
    expect(
      check(slider, {
        op: 'add_symbol_ref',
        parent: '@s:footer',
        symbol: 'row-1',
      }),
    ).toEqual([])
  })

  it.each([
    ['set_props', { op: 'set_props', node: '@s', patch: { a: 1 } }],
    ['set_node_name', { op: 'set_node_name', node: '@s', name: 'x' }],
    ['delete', { op: 'delete', node: '@s' }],
    ['duplicate', { op: 'duplicate', node: '@s' }],
    [
      'edit_richtext',
      {
        op: 'edit_richtext',
        node: '@s',
        path: 'body',
        edits: [{ action: 'append', content: { type: 'paragraph' } }],
      },
    ],
  ])('refuses a ref in the node field of a %s op', (_label, op) => {
    const [problem] = check(slider, op as EditOp)
    expect(problem?.message).toContain('`node` takes a node id')
  })

  it('refuses a ref in the target of a move op', () => {
    const messages = check(slider, {
      op: 'move',
      node: '@s',
      target: '@s',
      position: 'inside',
    }).map((problem) => problem.message)
    expect(messages).toHaveLength(2)
    expect(messages[1]).toContain('`target` takes a node id')
  })
})
