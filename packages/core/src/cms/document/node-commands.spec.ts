import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { testRegistry } from '../__tests__/fixtures.js'
import { createPageDocument } from './create-page-document.js'
import {
  duplicateNodeCommand,
  insertNodeCommand,
  moveNodeByCommand,
  moveNodeCommand,
  moveNodesCommand,
  pasteNodeCommand,
  placeSymbolCommand,
  removeNodeCommand,
  renameNodeCommand,
  unlinkSymbolCommand,
} from './node-commands.js'
import { decodeNodeSnapshot } from './node-snapshot.js'

function stackWithTexts() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: testRegistry })
  const stack = doc.addNode('root', 'stack', { gap: 0 })
  const slot = `${stack}:children`
  const first = doc.addNode(slot, 'text', { content: 'first' })
  const second = doc.addNode(slot, 'text', { content: 'second' })
  return { doc, stack, slot, first, second }
}

describe('removeNodeCommand', () => {
  it('deletes the node and returns the node to select next', () => {
    const { doc, stack, slot, first, second } = stackWithTexts()

    expect(removeNodeCommand(doc, first)).toBe(second)
    expect(doc.getChildren(slot)).toEqual([second])
    expect(removeNodeCommand(doc, second)).toBe(stack)
  })

  it('is its own undo step', () => {
    const { doc, slot, first, second } = stackWithTexts()

    removeNodeCommand(doc, first)
    doc.undoManager.undo()

    expect(doc.getChildren(slot)).toEqual([first, second])
  })
})

describe('duplicateNodeCommand', () => {
  it('places the copy right after the node as its own undo step', () => {
    const { doc, slot, first, second } = stackWithTexts()

    const copy = duplicateNodeCommand(doc, first)

    expect(doc.getChildren(slot)).toEqual([first, copy, second])
    doc.undoManager.undo()
    expect(doc.getChildren(slot)).toEqual([first, second])
  })
})

describe('moveNodeCommand', () => {
  it('moves the node beside a target', () => {
    const { doc, slot, first, second } = stackWithTexts()

    moveNodeCommand(doc, first, { nodeId: second, position: 'after' })

    expect(doc.getChildren(slot)).toEqual([second, first])
  })

  it('moves the node into a named slot', () => {
    const { doc, slot, first, second } = stackWithTexts()
    const columns = doc.addNode('root', 'twoColumns', { gap: 'medium' })

    moveNodeCommand(doc, second, {
      nodeId: columns,
      position: 'inside',
      slotName: 'right',
    })

    expect(doc.getChildren(`${columns}:right`)).toEqual([second])
    expect(doc.getChildren(slot)).toEqual([first])
  })

  it('is its own undo step', () => {
    const { doc, slot, first, second } = stackWithTexts()

    moveNodeCommand(doc, first, { nodeId: second, position: 'after' })
    doc.undoManager.undo()

    expect(doc.getChildren(slot)).toEqual([first, second])
  })
})

describe('moveNodeByCommand', () => {
  it('swaps the node with a sibling as its own undo step', () => {
    const { doc, slot, first, second } = stackWithTexts()

    expect(moveNodeByCommand(doc, second, -1)).toBe(true)
    expect(doc.getChildren(slot)).toEqual([second, first])
    doc.undoManager.undo()
    expect(doc.getChildren(slot)).toEqual([first, second])
  })

  it('moves nothing past the end of the slot', () => {
    const { doc, slot, first, second } = stackWithTexts()

    expect(moveNodeByCommand(doc, second, 1)).toBe(false)
    expect(doc.getChildren(slot)).toEqual([first, second])
  })
})

describe('insertNodeCommand', () => {
  it('adds a component at the target as its own undo step', () => {
    const { doc, slot, first, second } = stackWithTexts()

    const added = insertNodeCommand(doc, 'text', {
      nodeId: first,
      position: 'after',
    })

    expect(doc.getChildren(slot)).toEqual([first, added, second])
    doc.undoManager.undo()
    expect(doc.getChildren(slot)).toEqual([first, second])
  })

  it('adds into the named slot of a component', () => {
    const { doc } = stackWithTexts()
    const columns = doc.addNode('root', 'twoColumns', { gap: 'medium' })

    const added = insertNodeCommand(doc, 'text', {
      nodeId: columns,
      position: 'inside',
      slotName: 'right',
    })

    expect(doc.getChildren(`${columns}:right`)).toEqual([added])
  })
})

describe('pasteNodeCommand', () => {
  it('inserts a fresh copy of the snapshot as its own undo step', () => {
    const { doc, slot, first, second } = stackWithTexts()
    const snapshot = decodeNodeSnapshot(doc.copyNode(first))!

    const pasted = pasteNodeCommand(doc, snapshot, {
      nodeId: second,
      position: 'after',
    })

    expect(pasted).not.toBe(first)
    expect(doc.getChildren(slot)).toEqual([first, second, pasted])
    doc.undoManager.undo()
    expect(doc.getChildren(slot)).toEqual([first, second])
  })
})

describe('placeSymbolCommand', () => {
  it('puts the symbol in the place of the component as its own undo step', () => {
    const { doc, slot, first, second } = stackWithTexts()
    const symbol = doc.prepareSymbolFromNode(first)

    const placed = placeSymbolCommand(doc, first, symbol, 'Intro')

    expect(doc.getChildren(slot)).toEqual([placed, second])
    expect(doc.getNodeName(placed!)).toBe('Intro')
    doc.undoManager.undo()
    expect(doc.getChildren(slot)).toEqual([first, second])
    expect(placeSymbolCommand(doc, 'gone', symbol, 'Intro')).toBeNull()
  })
})

describe('unlinkSymbolCommand', () => {
  it('puts what the symbol holds in its place as its own undo step', () => {
    const { doc, slot, first, second } = stackWithTexts()
    const { refNodeId } = doc.createSymbolFromNode(first)

    const unlinked = unlinkSymbolCommand(doc, refNodeId)

    expect(doc.getChildren(slot)).toEqual([...unlinked, second])
    expect(unlinked.map((id) => doc.getNodeType(id))).toEqual(['text'])
    doc.undoManager.undo()
    expect(doc.getChildren(slot)).toEqual([refNodeId, second])
  })
})

describe('moveNodesCommand', () => {
  it('moves the nodes in order to the target as one undo step', () => {
    const { doc, slot, first, second } = stackWithTexts()
    const third = doc.addNode(slot, 'text', { content: 'third' })

    moveNodesCommand(doc, [third, first], {
      nodeId: second,
      position: 'before',
    })
    expect(doc.getChildren(slot)).toEqual([third, first, second])
    doc.undoManager.undo()
    expect(doc.getChildren(slot)).toEqual([first, second, third])
  })
})

describe('renameNodeCommand', () => {
  it('names a component and leaves slots alone', () => {
    const { doc, slot, first } = stackWithTexts()

    expect(renameNodeCommand(doc, first, 'Intro')).toBe(true)
    expect(doc.getNodeName(first)).toBe('Intro')
    expect(renameNodeCommand(doc, slot, 'Slot')).toBe(false)
  })
})
