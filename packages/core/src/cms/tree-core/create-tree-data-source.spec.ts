import { expect, it } from 'vitest'

import { createTreeDataSource, treeRowNode } from './create-tree-data-source.js'

const row = (rowId: string) => ({
  rowId,
  orderIndex: 'a0',
  sortPath: 'a0',
  name: rowId,
  nodeType: 'document',
})

it('orders siblings that share an order key by id', () => {
  const source = createTreeDataSource([row('b'), row('a')], (r) =>
    treeRowNode(r, {}),
  )
  expect(source.getChildren('root')).toEqual(['a', 'b'])
})
