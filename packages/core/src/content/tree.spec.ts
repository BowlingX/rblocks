import { describe, expect, it } from 'vitest'

import { ancestorsOf, toTree } from './tree.js'

const item = (...ids: string[]) => ({ id: ids.at(-1)!, tree: { ids } })

const shape = (nodes: ReturnType<typeof toTree>): unknown =>
  nodes.map((node) => [node.item.id, shape(node.children)])

describe('toTree', () => {
  it('nests items below the nearest item above them that is listed', () => {
    const items = [
      item('root'),
      item('root', 'child'),
      item('root', 'child', 'grandchild'),
      item('root', 'unlisted', 'below-unlisted'),
      item('gone', 'orphan'),
      { id: 'flat', tree: null },
    ]
    expect(shape(toTree(items))).toEqual([
      [
        'root',
        [
          ['child', [['grandchild', []]]],
          ['below-unlisted', []],
        ],
      ],
      ['orphan', []],
      ['flat', []],
    ])
  })
})

describe('ancestorsOf', () => {
  it('lists the listed items above an item from its root', () => {
    const items = [item('root'), item('root', 'child')]
    expect(
      ancestorsOf(items, item('root', 'child', 'unlisted', 'leaf')).map(
        ({ id }) => id,
      ),
    ).toEqual(['root', 'child'])
  })
})
