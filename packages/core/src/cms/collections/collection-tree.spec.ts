import { describe, expect, it } from 'vitest'

import { itemReference } from '#fields/reference/helpers.js'

import type { CollectionRow } from './collection-row.js'

import {
  collectionTree,
  siblingMove,
  topmost,
  trashPaths,
} from './collection-tree.js'

const row = (...ids: string[]) =>
  ({ rowId: ids.at(-1), treePath: ids }) as CollectionRow

const tree = collectionTree([
  row('a'),
  row('a', 'a1'),
  row('a', 'a2'),
  row('a', 'a2', 'a2x'),
  row('a', 'a3'),
  row('b'),
])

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

describe('topmost', () => {
  it('keeps the rows with none of the others above them', () => {
    expect(
      topmost([at('a2x'), at('a'), at('b'), row('c')]).map(
        ({ rowId }) => rowId,
      ),
    ).toEqual(['a', 'b', 'c'])
  })
})

describe('trashPaths', () => {
  const deleted = (id: string, parent: string | null, deletedAt: string) =>
    ({
      rowId: id,
      deletedAt,
      draftData: { parent: parent && itemReference('topics', parent) },
    }) as CollectionRow & { deletedAt: string }

  it('places deleted rows below the parent they were deleted with', () => {
    expect(
      trashPaths(
        [
          deleted('grandchild', 'child', 't2'),
          deleted('child', 'parent', 't2'),
          deleted('parent', null, 't2'),
          deleted('earlier', 'parent', 't1'),
        ],
        'parent',
      ).map((row) => row.treePath),
    ).toEqual([
      ['parent', 'child', 'grandchild'],
      ['parent', 'child'],
      ['parent'],
      ['earlier'],
    ])
  })

  it('cuts a parent cycle deleted together', () => {
    expect(
      trashPaths(
        [deleted('a', 'b', 't1'), deleted('b', 'a', 't1')],
        'parent',
      ).map((row) => row.treePath),
    ).toEqual([['b', 'a'], ['b']])
  })
})
