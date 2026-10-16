import { expect, it } from 'vitest'
import * as Y from 'yjs'

import { createPeer, sync } from './__tests__/peers.js'
import { Ytree } from './ytree.js'

it('repairs opposing concurrent moves the same way on every peer', () => {
  const left = createPeer(1)
  left.tree.createNode('root', 'node-a', null)
  left.tree.createNode('root', 'node-b', null)
  const right = createPeer(2)
  sync(left.doc, right.doc)

  left.tree.moveChildToParent('node-a', 'node-b')
  right.tree.moveChildToParent('node-b', 'node-a')
  sync(left.doc, right.doc)

  for (const { tree } of [left, right]) {
    expect(tree.getAllDescendants('root')).toEqual(['node-a', 'node-b'])
    expect(tree.getNodeParentFromKey('node-b')).toBe('node-a')
  }
})

it('repairs a cycle already stored in the document', () => {
  const doc = new Y.Doc()
  const structure = doc.getMap<Y.Map<string>>('structure')
  for (const [key, parentKey] of [
    ['node-b', 'node-a'],
    ['node-a', 'node-b'],
  ] as const) {
    const entry = new Y.Map<string>()
    entry.set('parentKey', parentKey)
    entry.set('orderIndex', 'a0')
    structure.set(key, entry)
  }

  const tree = new Ytree(structure, doc.getMap('values'))

  expect(tree.getAllDescendants('root')).toEqual(['node-a', 'node-b'])
})
