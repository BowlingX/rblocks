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

it('detaches the root when a cycle runs through it, the same way on every peer', () => {
  const left = createPeer(1)
  left.tree.createNode('root', 'node-a', null)
  left.tree.createNode('node-a', 'node-b', null)
  const right = createPeer(2)
  sync(left.doc, right.doc)

  const corrupt = new Y.Doc()
  Y.applyUpdate(corrupt, Y.encodeStateAsUpdate(left.doc))
  corrupt
    .getMap<Y.Map<string>>('structure')
    .get('root')
    ?.set('parentKey', 'node-b')
  const update = Y.encodeStateAsUpdate(corrupt)
  Y.applyUpdate(left.doc, update)
  Y.applyUpdate(right.doc, update)
  sync(left.doc, right.doc)

  for (const { tree } of [left, right]) {
    expect(tree.getNodeParentFromKey('root')).toBeNull()
    expect(tree.getAllDescendants('root')).toEqual(['node-a', 'node-b'])
  }
})

it('keeps cycle repairs off the undo stack', () => {
  const left = createPeer(1)
  left.tree.createNode('root', 'node-a', null)
  left.tree.createNode('root', 'node-b', null)
  const right = createPeer(2)
  sync(left.doc, right.doc)
  left.tree.moveChildToParent('node-a', 'node-b')
  right.tree.moveChildToParent('node-b', 'node-a')
  const undoManager = new Y.UndoManager(left.structure, {
    trackedOrigins: new Set([null]),
  })

  Y.applyUpdate(left.doc, Y.encodeStateAsUpdate(right.doc), 'remote')

  expect(left.tree.getNodeParentFromKey('node-a')).toBe('root')
  expect(undoManager.undoStack).toHaveLength(0)
})
