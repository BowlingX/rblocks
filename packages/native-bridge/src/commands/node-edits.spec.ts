import { describe, expect, it } from 'vitest'

import { createDemoDocument } from '#__fixtures__/demo-document.js'
import { createSelectionStore, selectNodes } from '#selection'
import { BridgeError } from '#transport'

import {
  dropTargetOf,
  duplicateNode,
  moveNodeBy,
  moveNodes,
  removeNode,
  renameNode,
  stepHistory,
} from './node-edits.js'

function demo() {
  const { doc, ids } = createDemoDocument()
  return { doc, ids, selection: createSelectionStore() }
}

function refusal(run: () => unknown) {
  try {
    run()
  } catch (error) {
    if (error instanceof BridgeError) return error.code
    throw error
  }
  return null
}

describe('removeNode', () => {
  it('hands a removed selected node over to the node that follows it', () => {
    const { doc, ids, selection } = demo()
    selectNodes(selection, [ids.first])
    expect(removeNode(doc, selection, ids.first)).toEqual({
      nextNodeId: ids.second,
    })
    expect(doc.getChildren(ids.slot)).toEqual([ids.second])
    expect(selection.getState().nodeIds).toEqual([ids.second])
  })

  it('keeps the rest of a selection and leaves other selections alone', () => {
    const { doc, ids, selection } = demo()
    selectNodes(selection, [ids.first, ids.banner])
    removeNode(doc, selection, ids.first)
    expect(selection.getState().nodeIds).toEqual([ids.banner])
    selectNodes(selection, [ids.banner])
    removeNode(doc, selection, ids.second)
    expect(selection.getState().nodeIds).toEqual([ids.banner])
  })

  it('refuses slots and unknown nodes', () => {
    const { doc, ids, selection } = demo()
    expect(refusal(() => removeNode(doc, selection, ids.slot))).toBe(
      'not_found',
    )
    expect(refusal(() => removeNode(doc, selection, 'nope'))).toBe('not_found')
  })
})

it('duplicates a node right after it and selects the copy', () => {
  const { doc, ids, selection } = demo()
  const { nodeId } = duplicateNode(doc, selection, ids.first)
  expect(doc.getChildren(ids.slot)).toEqual([ids.first, nodeId, ids.second])
  expect(selection.getState().nodeIds).toEqual([nodeId])
})

describe('moveNodes', () => {
  it('moves nodes in order to a target as one undo step', () => {
    const { doc, ids } = demo()
    moveNodes(doc, [ids.second, ids.first], {
      targetId: ids.section,
      position: 'inside',
    })
    expect(doc.getChildren(ids.slot)).toEqual([ids.second, ids.first])
    moveNodes(doc, [ids.first], { targetId: ids.second, position: 'before' })
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second])
    stepHistory(doc, 'undo')
    expect(doc.getChildren(ids.slot)).toEqual([ids.second, ids.first])
  })

  it('rejects targets the drop rules forbid, such as a section in the card slot', () => {
    const { doc, ids } = demo()
    expect(
      refusal(() =>
        moveNodes(doc, [ids.banner], {
          targetId: ids.first,
          position: 'inside',
        }),
      ),
    ).toBe('rejected')
    expect(
      refusal(() =>
        moveNodes(doc, [ids.section], {
          targetId: ids.first,
          position: 'after',
        }),
      ),
    ).toBe('rejected')
    expect(
      refusal(() =>
        moveNodes(doc, ['nope'], { targetId: ids.first, position: 'after' }),
      ),
    ).toBe('not_found')
  })

  it('reads a named slot as the slot row of a node target', () => {
    const { ids } = demo()
    expect(
      dropTargetOf({
        nodeId: ids.section,
        position: 'inside',
        slotName: 'content',
      }),
    ).toEqual({ targetId: ids.slot, position: 'inside' })
    expect(dropTargetOf({ nodeId: ids.first, position: 'after' })).toEqual({
      targetId: ids.first,
      position: 'after',
    })
  })
})

it('swaps a node with a neighbour, and runs nothing without one', () => {
  const { doc, ids } = demo()
  expect(moveNodeBy(doc, ids.first, 1)).toEqual({ ran: true })
  expect(doc.getChildren(ids.slot)).toEqual([ids.second, ids.first])
  expect(moveNodeBy(doc, ids.first, 1)).toEqual({ ran: false })
})

it('renames a node as one undo step and steps through the history', () => {
  const { doc, ids } = demo()
  expect(stepHistory(doc, 'undo')).toEqual({ ran: false })
  renameNode(doc, ids.banner, 'Hero')
  expect(doc.getNodeName(ids.banner)).toBe('Hero')
  expect(stepHistory(doc, 'undo')).toEqual({ ran: true })
  expect(doc.getNodeName(ids.banner)).toBeNull()
  expect(stepHistory(doc, 'redo')).toEqual({ ran: true })
  expect(doc.getNodeName(ids.banner)).toBe('Hero')
  expect(stepHistory(doc, 'redo')).toEqual({ ran: false })
})
