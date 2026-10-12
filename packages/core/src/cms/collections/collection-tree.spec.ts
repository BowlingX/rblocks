import { describe, expect, it } from 'vitest'

import { itemReference } from '#fields/reference/helpers.js'

import type { CollectionRow } from './collection-row.js'

import { collectionTree, deepestFirst, siblingMove } from './collection-tree.js'

const row = (id: string, parent: string | null = null) =>
  ({
    rowId: id,
    draftData: { parent: parent ? itemReference('categories', parent) : null },
  }) as CollectionRow

const tree = collectionTree(
  [
    row('a'),
    row('a1', 'a'),
    row('a2', 'a'),
    row('a2x', 'a2'),
    row('a3', 'a'),
    row('b'),
  ],
  'parent',
)

const at = (id: string) => tree.byId.get(id)!

const move = (
  id: string,
  previous: string | null,
  next: string | null,
): Parameters<typeof siblingMove>[0] => ({
  row: at(id),
  previous: previous ? at(previous) : null,
  next: next ? at(next) : null,
})

const ids = (result: ReturnType<typeof siblingMove>) =>
  result && [result.previous?.rowId ?? null, result.next?.rowId ?? null]

describe('siblingMove', () => {
  it('moves a row before a sibling, past the expanded children of the one before', () => {
    expect(ids(siblingMove(move('a1', 'a2x', 'a3'), tree))).toEqual([
      'a2',
      'a3',
    ])
    expect(ids(siblingMove(move('a3', 'a', 'a1'), tree))).toEqual([null, 'a1'])
  })

  it('moves a row to the end of its siblings', () => {
    expect(ids(siblingMove(move('a1', 'a3', 'b'), tree))).toEqual(['a3', null])
    expect(ids(siblingMove(move('a', 'b', null), tree))).toEqual(['b', null])
  })

  it('ignores drops into another group', () => {
    expect(siblingMove(move('a1', 'a2', 'a2x'), tree)).toBeNull()
    expect(siblingMove(move('a1', 'b', null), tree)).toBeNull()
    expect(siblingMove(move('b', 'a', 'a1'), tree)).toBeNull()
  })
})

describe('deepestFirst', () => {
  it('groups rows by depth, deepest first', () => {
    const groups = deepestFirst([at('a'), at('a2x'), at('a1')], tree)
    expect(groups.map((group) => group.map(({ rowId }) => rowId))).toEqual([
      ['a2x'],
      ['a1'],
      ['a'],
    ])
  })
})
