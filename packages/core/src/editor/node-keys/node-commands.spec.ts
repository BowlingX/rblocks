import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { testRegistry } from '#cms/__tests__/fixtures.js'
import { createPageDocument } from '#cms/document.js'

import {
  duplicateNodeCommand,
  moveNodeCommand,
  removeNodeCommand,
} from './node-commands.js'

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
  it('moves the node beside a target and keeps it selected', () => {
    const { doc, slot, first, second } = stackWithTexts()

    expect(moveNodeCommand(doc, first, second, 'after')).toBe(first)
    expect(doc.getChildren(slot)).toEqual([second, first])
  })

  it('moves the node into a named slot', () => {
    const { doc, slot, first, second } = stackWithTexts()
    const columns = doc.addNode('root', 'twoColumns', { gap: 'medium' })

    moveNodeCommand(doc, second, columns, 'inside', 'right')

    expect(doc.getChildren(`${columns}:right`)).toEqual([second])
    expect(doc.getChildren(slot)).toEqual([first])
  })

  it('is its own undo step', () => {
    const { doc, slot, first, second } = stackWithTexts()

    moveNodeCommand(doc, first, second, 'after')
    doc.undoManager.undo()

    expect(doc.getChildren(slot)).toEqual([first, second])
  })
})
