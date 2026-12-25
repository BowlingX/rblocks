import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { createSymbolDocument } from '#__fixtures__/demo-document.js'
import { createDemoEdit, refusal } from '#__fixtures__/demo-edits.js'

import { copyNode, nodeCommands, pasteNode } from './node-clipboard.js'
import { stepHistory } from './node-edits.js'

const intl = createIntl({ locale: 'en' })

describe('copyNode', () => {
  it('copies a component with its label and the components inside it', () => {
    const { doc, ids } = createDemoEdit()
    expect(copyNode(doc, intl, ids.first).clip).toMatchObject({
      label: 'First card',
      count: 1,
    })
    expect(copyNode(doc, intl, ids.section).clip.count).toBe(3)
  })

  it('refuses slots and unknown nodes', () => {
    const { doc, ids } = createDemoEdit()
    expect(refusal(() => copyNode(doc, intl, ids.slot))).toBe('not_found')
    expect(refusal(() => copyNode(doc, intl, 'missing'))).toBe('not_found')
  })
})

describe('pasteNode', () => {
  it('pastes after the node as one undo step and selects the copy', () => {
    const { doc, ids, selection } = createDemoEdit()
    const { snapshot } = copyNode(doc, intl, ids.first).clip
    const { nodeId } = pasteNode(doc, selection, snapshot, ids.second)
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second, nodeId])
    expect(selection.getState().nodeIds).toEqual([nodeId])
    stepHistory(doc, 'undo')
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second])
  })

  it('pastes beside a node at the root, and at the end of the root without a node', () => {
    const { doc, ids, selection } = createDemoEdit()
    const card = copyNode(doc, intl, ids.first).clip.snapshot
    const beside = pasteNode(doc, selection, card, ids.banner).nodeId
    expect(doc.getChildren('root')).toEqual([ids.banner, beside, ids.section])
    const section = copyNode(doc, intl, ids.section).clip.snapshot
    const atRoot = pasteNode(doc, selection, section, null).nodeId
    expect(doc.getChildren('root').at(-1)).toBe(atRoot)
  })

  it('rejects a copy nothing takes and an unreadable one', () => {
    const { doc, ids, selection } = createDemoEdit()
    const section = copyNode(doc, intl, ids.section).clip.snapshot
    expect(refusal(() => pasteNode(doc, selection, section, ids.first))).toBe(
      'rejected',
    )
    expect(refusal(() => pasteNode(doc, selection, 'AAAA', null))).toBe(
      'rejected',
    )
    expect(refusal(() => pasteNode(doc, selection, section, 'missing'))).toBe(
      'not_found',
    )
  })
})

describe('nodeCommands', () => {
  it('tells moves, paste, the parent and where a component can be added for the nodes', () => {
    const { doc, ids } = createDemoEdit()
    const card = copyNode(doc, intl, ids.first).clip.snapshot
    expect(nodeCommands(doc, [ids.first], card)).toEqual({
      moveUp: false,
      moveDown: true,
      paste: true,
      parentId: ids.section,
      insert: [
        {
          target: { targetId: ids.first, position: 'before' },
          slot: null,
          disabled: false,
        },
        {
          target: { targetId: ids.first, position: 'after' },
          slot: null,
          disabled: false,
        },
      ],
      symbolId: null,
      createsSymbol: false,
      unlinksSymbol: false,
    })
    expect(nodeCommands(doc, [ids.first, ids.second], null)).toEqual({
      moveUp: false,
      moveDown: false,
      paste: false,
      parentId: ids.section,
      insert: [],
      symbolId: null,
      createsSymbol: false,
      unlinksSymbol: false,
    })
    expect(nodeCommands(doc, [ids.banner], card).parentId).toBeNull()
  })

  it('names the symbol one node shows', () => {
    const { doc, ids } = createSymbolDocument()
    const symbolId = doc.getSymbolRefId(ids.symbolRef)
    expect(symbolId).not.toBeNull()
    expect(nodeCommands(doc, [ids.symbolRef], null)).toMatchObject({
      symbolId,
      createsSymbol: false,
      unlinksSymbol: true,
    })
    expect(nodeCommands(doc, [], null).symbolId).toBeNull()
  })

  it('creates a symbol from one component whose place takes one', () => {
    const { doc, ids } = createDemoEdit()
    const creates = (...nodeIds: string[]) =>
      nodeCommands(doc, nodeIds, null).createsSymbol
    expect(creates(ids.section)).toBe(true)
    expect(creates(ids.first)).toBe(false)
    expect(creates(ids.banner, ids.section)).toBe(false)
    expect(creates()).toBe(false)
  })

  it('moves nodes up or down only within one slot', () => {
    const { doc, ids } = createDemoEdit()
    expect(nodeCommands(doc, [ids.second, ids.section], null)).toMatchObject({
      moveUp: false,
      moveDown: false,
    })
    expect(nodeCommands(doc, [ids.second, ids.banner], null)).toMatchObject({
      moveUp: false,
      moveDown: false,
    })
  })

  it('pastes at the root without nodes, and refuses unknown nodes', () => {
    const { doc, ids } = createDemoEdit()
    const section = copyNode(doc, intl, ids.section).clip.snapshot
    expect(nodeCommands(doc, [], section)).toMatchObject({
      moveUp: false,
      moveDown: false,
      paste: true,
      parentId: null,
    })
    expect(nodeCommands(doc, [ids.first], section).paste).toBe(false)
    expect(refusal(() => nodeCommands(doc, ['missing'], null))).toBe(
      'not_found',
    )
  })
})
