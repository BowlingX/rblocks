import { describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import { Ytree } from './ytree.js'

type NodeValue = { name: string } | null

function createPeer(clientId: number) {
  const doc = new Y.Doc()
  doc.clientID = clientId
  const structure = doc.getMap('structure') as Y.Map<Y.Map<string>>
  const values = doc.getMap('values') as Y.Map<NodeValue>
  const tree = new Ytree<{ name: string }>(structure, values)
  return { doc, structure, values, tree }
}

function transactionUpdate(doc: Y.Doc, write: () => void) {
  const before = Y.encodeStateVector(doc)
  doc.transact(write)
  return Y.encodeStateAsUpdate(doc, before)
}

function structureEntry(parentKey: string, orderIndex: string) {
  const entry = new Y.Map<string>()
  entry.set('parentKey', parentKey)
  entry.set('orderIndex', orderIndex)
  return entry
}

describe('Ytree remote delete/re-add of a watched key across separate transactions', () => {
  it('keeps notifying root children observers after a remote clear + rewrite arrives as two transactions', () => {
    const server = createPeer(999)
    server.tree.createNode('root', 'node-banner', { name: 'Banner' })

    const client = createPeer(1)
    const canvasObserver = vi.fn()
    const outlineObserver = vi.fn()
    client.tree.observeChildren('root', canvasObserver)
    client.tree.observe(outlineObserver)

    Y.applyUpdate(client.doc, Y.encodeStateAsUpdate(server.doc))

    expect(canvasObserver).toHaveBeenCalled()
    expect(client.tree.getNodeChildrenFromKey('root')).toEqual(['node-banner'])

    const clearUpdate = transactionUpdate(server.doc, () => {
      server.structure.clear()
      server.values.clear()
    })
    const rewriteUpdate = transactionUpdate(server.doc, () => {
      server.structure.set('root', structureEntry('', 'a0'))
      server.structure.set('node-banner', structureEntry('root', 'a1'))
      server.values.set('root', null)
      server.values.set('node-banner', { name: 'Banner' })
    })

    Y.applyUpdate(client.doc, clearUpdate)
    Y.applyUpdate(client.doc, rewriteUpdate)

    expect(client.tree.getNodeChildrenFromKey('root')).toEqual(['node-banner'])

    canvasObserver.mockClear()
    outlineObserver.mockClear()

    client.tree.createNode('root', 'node-added', { name: 'Added' })

    expect(client.tree.getNodeChildrenFromKey('root')).toEqual([
      'node-banner',
      'node-added',
    ])
    expect(outlineObserver).toHaveBeenCalled()
    expect(canvasObserver).toHaveBeenCalled()
  })

  it('keeps notifying slot children observers after a remote delete + re-create of the slot key in separate transactions', () => {
    const server = createPeer(999)
    server.tree.createNode('root', 'node-banner', { name: 'Banner' })

    const client = createPeer(1)
    Y.applyUpdate(client.doc, Y.encodeStateAsUpdate(server.doc))

    const slotObserver = vi.fn()
    client.tree.observeChildren('node-banner', slotObserver)

    const firstChildUpdate = transactionUpdate(server.doc, () => {
      server.tree.createNode('node-banner', 'node-child-1', { name: 'Child 1' })
    })
    Y.applyUpdate(client.doc, firstChildUpdate)

    expect(slotObserver).toHaveBeenCalledTimes(1)
    expect(client.tree.getNodeChildrenFromKey('node-banner')).toEqual([
      'node-child-1',
    ])

    const deleteUpdate = transactionUpdate(server.doc, () => {
      server.tree.deleteNodeAndDescendants('node-banner')
    })
    const recreateUpdate = transactionUpdate(server.doc, () => {
      server.tree.createNode('root', 'node-banner', { name: 'Banner' })
    })

    Y.applyUpdate(client.doc, deleteUpdate)
    Y.applyUpdate(client.doc, recreateUpdate)

    slotObserver.mockClear()

    const secondChildUpdate = transactionUpdate(server.doc, () => {
      server.tree.createNode('node-banner', 'node-child-2', { name: 'Child 2' })
    })
    Y.applyUpdate(client.doc, secondChildUpdate)

    expect(client.tree.getNodeChildrenFromKey('node-banner')).toEqual([
      'node-child-2',
    ])
    expect(slotObserver).toHaveBeenCalled()
  })

  it('reindexes and notifies when a remote reparent arrives as a single-transaction update action', () => {
    const server = createPeer(999)
    server.tree.createNode('root', 'node-banner', { name: 'Banner' })
    server.tree.createNode('root', 'node-other', { name: 'Other' })

    const client = createPeer(1)
    Y.applyUpdate(client.doc, Y.encodeStateAsUpdate(server.doc))

    expect(client.tree.getNodeChildrenFromKey('root')).toEqual([
      'node-banner',
      'node-other',
    ])

    const rootObserver = vi.fn()
    const otherObserver = vi.fn()
    client.tree.observeChildren('root', rootObserver)
    client.tree.observeChildren('node-other', otherObserver)

    const reparentUpdate = transactionUpdate(server.doc, () => {
      server.tree.deleteNode('node-banner')
      server.tree.createNode('node-other', 'node-banner', { name: 'Banner' })
    })
    Y.applyUpdate(client.doc, reparentUpdate)

    expect(client.tree.getNodeParentFromKey('node-banner')).toBe('node-other')
    expect(client.tree.getNodeChildrenFromKey('node-other')).toEqual([
      'node-banner',
    ])
    expect(client.tree.getNodeChildrenFromKey('root')).toEqual(['node-other'])
    expect(rootObserver).toHaveBeenCalled()
    expect(otherObserver).toHaveBeenCalled()
  })
})
