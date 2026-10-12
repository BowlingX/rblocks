import { describe, expect, it } from 'vitest'

import { itemReference } from '#fields/reference/helpers.js'

import { ancestorsOf, toTree } from './tree.js'

const item = (id: string, parent: string | null) => ({
  id,
  data: { parent: parent ? itemReference('categories', parent) : null },
})

const shape = (nodes: ReturnType<typeof toTree>): unknown =>
  nodes.map((node) => [node.item.id, shape(node.children)])

describe('toTree', () => {
  it('nests items below their parents, with orphans and cycles at the root', () => {
    const items = [
      item('root', null),
      item('child', 'root'),
      item('grandchild', 'child'),
      item('orphan', 'gone'),
      item('a', 'b'),
      item('b', 'a'),
      item('below-cycle', 'a'),
    ]
    expect(shape(toTree(items, 'parent'))).toEqual([
      ['root', [['child', [['grandchild', []]]]]],
      ['orphan', []],
      ['a', [['below-cycle', []]]],
      ['b', []],
    ])
  })
})

describe('ancestorsOf', () => {
  it('lists the items above an item from its root, stopping at a cycle', () => {
    const items = [
      item('root', null),
      item('child', 'root'),
      item('grandchild', 'child'),
      item('a', 'b'),
      item('b', 'a'),
    ]
    expect(
      ancestorsOf(items, 'grandchild', 'parent').map(({ id }) => id),
    ).toEqual(['root', 'child'])
    expect(ancestorsOf(items, 'a', 'parent').map(({ id }) => id)).toEqual(['b'])
  })
})
