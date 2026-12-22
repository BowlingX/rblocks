import { expect, it } from 'vitest'
import * as Y from 'yjs'

import { createPeer, sync } from './__tests__/peers.js'
import { Ytree } from './ytree.js'

it('deletes nodes added under a concurrently deleted node on every peer', () => {
  const left = createPeer(1)
  left.tree.createNode('root', 'node-a', null)
  const right = createPeer(2)
  sync(left.doc, right.doc)

  left.doc.transact(() => left.tree.deleteNodeAndDescendants('node-a'))
  right.doc.transact(() => {
    right.tree.createNode('node-a', 'node-b', null)
    right.tree.createNode('node-b', 'node-c', null)
  })
  sync(left.doc, right.doc)

  for (const { structure, values, tree } of [left, right]) {
    expect([...structure.keys()]).toEqual(['root'])
    expect([...values.keys()]).toEqual(['root'])
    expect(tree.getNodeChildrenFromKey('node-a')).toEqual([])
  }
})

it('ignores an entry that is no node, stored before or received later', () => {
  const doc = new Y.Doc()
  const structure = doc.getMap<Y.Map<string>>('structure')
  const malformed = 'text' as unknown as Y.Map<string>
  structure.set('stored', malformed)

  const tree = new Ytree(structure, doc.getMap('values'))
  tree.createNode('root', 'node-a', null)
  structure.set('received', malformed)
  structure.set('node-a', malformed)
  tree.createNode('root', 'node-b', null)

  expect(tree.hasNode('stored')).toBe(false)
  expect(tree.hasNode('received')).toBe(false)
  expect(tree.getNodeChildrenFromKey('root')).toEqual(['node-b'])
})

it('deletes an orphan already stored in the document', () => {
  const doc = new Y.Doc()
  const structure = doc.getMap<Y.Map<string>>('structure')
  for (const [key, parentKey] of [
    ['node-a', 'root'],
    ['node-b', 'node-a'],
  ] as const) {
    const entry = new Y.Map<string>()
    entry.set('parentKey', parentKey)
    entry.set('orderIndex', 'a0')
    structure.set(key, entry)
  }
  structure.delete('node-a')

  const tree = new Ytree(structure, doc.getMap('values'))

  expect(tree.hasNode('node-b')).toBe(false)
})
