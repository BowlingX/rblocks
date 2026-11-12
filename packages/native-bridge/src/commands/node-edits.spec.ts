import { describe, expect, it } from 'vitest'

import { createDemoDocument } from '#__fixtures__/demo-document.js'
import { createSelectionStore, selectNodes } from '#selection'
import { BridgeError } from '#transport'

import {
  duplicateNodes,
  moveNodes,
  moveNodesBy,
  removeNodes,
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

describe('removeNodes', () => {
  it('hands a removed selected node over to the node that follows it', () => {
    const { doc, ids, selection } = demo()
    selectNodes(selection, [ids.first])
    expect(removeNodes(doc, selection, [ids.first])).toEqual({
      nextNodeId: ids.second,
    })
    expect(doc.getChildren(ids.slot)).toEqual([ids.second])
    expect(selection.getState().nodeIds).toEqual([ids.second])
  })

  it('keeps the rest of a selection and leaves other selections alone', () => {
    const { doc, ids, selection } = demo()
    selectNodes(selection, [ids.first, ids.banner])
    removeNodes(doc, selection, [ids.first])
    expect(selection.getState().nodeIds).toEqual([ids.banner])
    selectNodes(selection, [ids.banner])
    removeNodes(doc, selection, [ids.second])
    expect(selection.getState().nodeIds).toEqual([ids.banner])
  })

  it('removes several nodes as one undo step and hands over to what remains', () => {
    const { doc, ids, selection } = demo()
    selectNodes(selection, [ids.first, ids.second])
    expect(removeNodes(doc, selection, [ids.first, ids.second])).toEqual({
      nextNodeId: ids.section,
    })
    expect(doc.getChildren(ids.slot)).toEqual([])
    expect(selection.getState().nodeIds).toEqual([ids.section])
    stepHistory(doc, 'undo')
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second])
  })

  it('removes only the outermost of nested nodes and hands over past them', () => {
    const { doc, ids, selection } = demo()
    selectNodes(selection, [ids.first, ids.section, ids.banner])
    expect(removeNodes(doc, selection, [ids.first, ids.section])).toEqual({
      nextNodeId: ids.banner,
    })
    expect(doc.getChildren('root')).toEqual([ids.banner])
    expect(selection.getState().nodeIds).toEqual([ids.banner])
    stepHistory(doc, 'undo')
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second])
  })

  it('refuses slots and unknown nodes', () => {
    const { doc, ids, selection } = demo()
    expect(refusal(() => removeNodes(doc, selection, [ids.slot]))).toBe(
      'not_found',
    )
    expect(
      refusal(() => removeNodes(doc, selection, [ids.first, 'nope'])),
    ).toBe('not_found')
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second])
  })
})

it('duplicates nodes right after each as one undo step and selects the copies', () => {
  const { doc, ids, selection } = demo()
  const { nodeIds } = duplicateNodes(doc, selection, [ids.first, ids.second])
  const [first, second] = nodeIds
  expect(doc.getChildren(ids.slot)).toEqual([
    ids.first,
    first,
    ids.second,
    second,
  ])
  expect(selection.getState().nodeIds).toEqual(nodeIds)
  stepHistory(doc, 'undo')
  expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second])
})

it('duplicates only the outermost of nested nodes', () => {
  const { doc, ids, selection } = demo()
  const { nodeIds } = duplicateNodes(doc, selection, [ids.first, ids.section])
  expect(nodeIds).toHaveLength(1)
  expect(doc.getChildren('root')).toEqual([ids.banner, ids.section, nodeIds[0]])
  expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second])
})

describe('moveNodes', () => {
  it('moves nodes in order to a target as one undo step', () => {
    const { doc, ids } = demo()
    moveNodes(doc, [ids.second, ids.first], {
      targetId: ids.slot,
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
})

it('moves nodes past a neighbour, and runs nothing without one', () => {
  const { doc, ids } = demo()
  expect(moveNodesBy(doc, [ids.first], 1)).toEqual({ ran: true })
  expect(doc.getChildren(ids.slot)).toEqual([ids.second, ids.first])
  expect(moveNodesBy(doc, [ids.first], 1)).toEqual({ ran: false })
  expect(moveNodesBy(doc, [ids.second, ids.first], -1)).toEqual({
    ran: false,
  })
})

it('moves nodes past a neighbour in their slot order, and runs nothing across slots', () => {
  const { doc, ids } = demo()
  const card = doc.addNode(ids.slot, 'card', { label: 'Third card' })
  expect(moveNodesBy(doc, [card, ids.first], 1)).toEqual({ ran: false })
  expect(moveNodesBy(doc, [ids.second, ids.first], 1)).toEqual({ ran: true })
  expect(doc.getChildren(ids.slot)).toEqual([card, ids.first, ids.second])
  expect(moveNodesBy(doc, [ids.banner, ids.first], -1)).toEqual({
    ran: false,
  })
  expect(doc.getChildren('root')).toEqual([ids.banner, ids.section])
  expect(doc.getChildren(ids.slot)).toEqual([card, ids.first, ids.second])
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
