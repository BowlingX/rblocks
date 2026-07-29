import { describe, expect, it } from 'vitest'

import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { EditOp } from './ops.js'

import { staticOpProblems } from './static-checks.js'

const components: ComponentDescriptor[] = [
  {
    type: 'hero',
    propsSchema: {},
    slots: [{ name: 'actions', allowedTypes: [] }],
    externalFields: [],
    richText: [],
    references: [],
  },
]

function check(...ops: EditOp[]) {
  return staticOpProblems(ops, components)
}

describe('staticOpProblems', () => {
  it('accepts a well-formed batch', () => {
    expect(
      check(
        { op: 'add_component', parent: 'root', type: 'hero' },
        { op: 'add_component', parent: 'n1:actions', type: 'hero' },
      ),
    ).toEqual([])
  })

  it('rejects a parent that is neither root nor a slot', () => {
    // A subtree parked under a component is dropped by both renderers while
    // still being emitted by the serializer, so it fails silently.
    const [problem] = check({
      op: 'add_component',
      parent: 'n1',
      type: 'hero',
    })
    expect(problem?.message).toContain('slot id')
  })

  it('accepts a ref address as a parent, and reports it through the ref checks', () => {
    expect(
      check(
        { op: 'add_component', parent: 'root', type: 'hero', ref: 'h' },
        { op: 'add_component', parent: '@h:actions', type: 'hero' },
      ),
    ).toEqual([])

    const messages = check({
      op: 'add_component',
      parent: '@h:actions',
      type: 'hero',
    }).map((problem) => problem.message)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('No op in this batch defines ref "h"')
  })

  it('reports a ref address with no slot once, as a ref problem', () => {
    const messages = check(
      { op: 'add_component', parent: 'root', type: 'hero', ref: 'h' },
      { op: 'add_component', parent: '@h', type: 'hero' },
    ).map((problem) => problem.message)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('names a ref but no slot')
  })

  it('rejects a seedDefaultSlots name the type does not declare', () => {
    // Core seeds only declared slots, so a typo here would silently seed
    // everything the caller thought it had suppressed.
    const [problem] = check({
      op: 'add_component',
      parent: 'root',
      type: 'hero',
      seedDefaultSlots: ['action'],
    })
    expect(problem?.message).toContain('is not a slot of "hero"')
    expect(problem?.message).toContain('Its slots are: actions.')
  })

  it('accepts a seedDefaultSlots name the type declares', () => {
    expect(
      check({
        op: 'add_component',
        parent: 'root',
        type: 'hero',
        seedDefaultSlots: ['actions'],
      }),
    ).toEqual([])
  })

  it('rejects an unknown component type', () => {
    expect(
      check({ op: 'add_component', parent: 'root', type: 'nope' })[0]?.message,
    ).toContain('Unknown component type')
  })

  it('rejects before/after against a slot target', () => {
    // canDropType answers true here because it resolves the parent to the
    // slot's owner, which also launders the slot's allowedTypes.
    const [problem] = check({
      op: 'move',
      node: 'n2',
      target: 'n1:actions',
      position: 'after',
    })
    expect(problem?.message).toContain('only be moved `inside`')
  })

  it('allows inside against a slot target', () => {
    expect(
      check({
        op: 'move',
        node: 'n2',
        target: 'n1:actions',
        position: 'inside',
      }),
    ).toEqual([])
  })

  it('refuses to delete the root', () => {
    // deleteNode empties `values` before the tree layer throws, and Y.transact
    // does not roll back, so the wipe would commit and broadcast.
    expect(check({ op: 'delete', node: 'root' })[0]?.message).toContain(
      'cannot be deleted',
    )
  })

  it('refuses to duplicate or move the root', () => {
    expect(check({ op: 'duplicate', node: 'root' })).toHaveLength(1)
    expect(
      check({ op: 'move', node: 'root', target: 'n1', position: 'after' }),
    ).toHaveLength(1)
  })

  it('refuses to delete, duplicate or move a slot', () => {
    // A slot is created with its component and addressed through it —
    // detaching it leaves nowhere to put children, and every renderer drops
    // what hangs below.
    expect(check({ op: 'delete', node: 'n1:actions' })[0]?.message).toContain(
      'cannot be deleted',
    )
    expect(
      check({ op: 'duplicate', node: 'n1:actions' })[0]?.message,
    ).toContain('cannot be duplicated')
    expect(
      check({
        op: 'move',
        node: 'n1:actions',
        target: 'n2',
        position: 'after',
      })[0]?.message,
    ).toContain('cannot be moved')
  })

  it('reports every failing op, not just the first', () => {
    const problems = check(
      { op: 'add_component', parent: 'n1', type: 'nope' },
      { op: 'delete', node: 'root' },
    )
    expect(problems).toHaveLength(3)
    expect(problems.map((problem) => problem.index).toSorted()).toEqual([
      0, 0, 1,
    ])
  })
})

const paragraph = {
  type: 'paragraph',
  content: [{ type: 'text', text: 'x' }],
}

function richtextOp(
  edits: Extract<EditOp, { op: 'edit_richtext' }>['edits'],
): EditOp {
  return { op: 'edit_richtext', node: 'n1', path: 'body', edits }
}

describe('staticOpProblems for edit_richtext', () => {
  it('accepts a well-formed edit batch', () => {
    expect(
      check(
        richtextOp([
          { action: 'replace', index: 0, expect: 'old', content: paragraph },
          { action: 'delete', index: 2 },
          { action: 'insert_after', index: 1, content: [paragraph] },
          { action: 'append', content: paragraph },
        ]),
      ),
    ).toEqual([])
  })

  it.each([
    [
      'append with an index',
      { action: 'append', index: 0, content: paragraph },
      'takes no `index`',
    ],
    [
      'append with an expect',
      { action: 'append', expect: 'x', content: paragraph },
      '`expect` guards',
    ],
    [
      'replace without an index',
      { action: 'replace', content: paragraph },
      'needs `index`',
    ],
    [
      'delete with content',
      { action: 'delete', index: 0, content: paragraph },
      'takes no content',
    ],
    [
      'insert_before without content',
      { action: 'insert_before', index: 0 },
      'needs `content`',
    ],
    [
      'a doc wrapper as content',
      {
        action: 'append',
        content: { type: 'doc', content: [paragraph] },
      },
      'not a whole `doc`',
    ],
    [
      'a bare text node as content',
      { action: 'append', content: { type: 'text', text: 'x' } },
      'wrap it in a block',
    ],
  ] as const)('rejects %s', (_label, step, fragment) => {
    const [problem] = check(
      richtextOp([
        step as Extract<EditOp, { op: 'edit_richtext' }>['edits'][0],
      ]),
    )
    expect(problem?.message).toContain(fragment)
  })

  it('rejects a second replace or delete on one index', () => {
    const [problem] = check(
      richtextOp([
        { action: 'replace', index: 1, content: paragraph },
        { action: 'delete', index: 1 },
      ]),
    )
    expect(problem?.message).toContain('replaced or deleted once')
  })

  it('rejects two edit_richtext ops on the same field', () => {
    const problems = check(
      richtextOp([{ action: 'append', content: paragraph }]),
      richtextOp([{ action: 'append', content: paragraph }]),
    )
    expect(problems[0]?.index).toBe(1)
    expect(problems[0]?.message).toContain('merge both into one op')
  })

  it('allows edit_richtext ops on different fields of one node', () => {
    expect(
      check(richtextOp([{ action: 'append', content: paragraph }]), {
        op: 'edit_richtext',
        node: 'n1',
        path: 'intro',
        edits: [{ action: 'append', content: paragraph }],
      }),
    ).toEqual([])
  })

  it.each([
    ['the same path', 'body'],
    ['a parent path', 'items'],
    ['a path into the field', 'body.content'],
  ])('rejects a set_props write to %s in the same batch', (_label, path) => {
    const problems = check(
      {
        op: 'edit_richtext',
        node: 'n1',
        path: path === 'items' ? 'items.0.body' : 'body',
        edits: [{ action: 'append', content: paragraph }],
      },
      { op: 'set_props', node: 'n1', patch: { [path]: {} } },
    )
    expect(problems[0]?.message).toContain('cannot share a batch')
  })

  it('allows set_props on other fields of the same node', () => {
    expect(
      check(richtextOp([{ action: 'append', content: paragraph }]), {
        op: 'set_props',
        node: 'n1',
        patch: { title: 'x' },
      }),
    ).toEqual([])
  })
})
