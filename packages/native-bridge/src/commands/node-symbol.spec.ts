import { describe, expect, it } from 'vitest'

import { createSymbolDocument } from '#__fixtures__/demo-document.js'
import { createDemoEdit, refusal } from '#__fixtures__/demo-edits.js'
import { createSelectionStore } from '#selection'

import { nodeCommands } from './node-clipboard.js'
import { removeNodes, stepHistory } from './node-edits.js'
import { extractSymbol, placeSymbol, unlinkSymbol } from './node-symbol.js'

describe('extractSymbol', () => {
  it('answers with the content of a new symbol and leaves the document as it is', () => {
    const { doc, ids } = createDemoEdit()
    const { symbolId, content } = extractSymbol(doc, ids.section)
    expect(content).not.toBe('')
    expect(doc.getChildren('root')).toEqual([ids.banner, ids.section])
    expect(doc.getSymbolIds()).not.toContain(symbolId)
    expect(doc.undoManager.canUndo()).toBe(false)
  })

  it('refuses symbols, slots, unknown nodes and a component whose slot takes no symbol', () => {
    const { doc, ids } = createDemoEdit()
    const symbols = createSymbolDocument()
    expect(
      refusal(() => extractSymbol(symbols.doc, symbols.ids.symbolRef)),
    ).toBe('rejected')
    expect(refusal(() => extractSymbol(doc, ids.first))).toBe('rejected')
    expect(refusal(() => extractSymbol(doc, ids.slot))).toBe('not_found')
    expect(refusal(() => extractSymbol(doc, 'missing'))).toBe('not_found')
  })
})

describe('placeSymbol', () => {
  it('shows the symbol in the place of the component as one undo step and selects it', () => {
    const { doc, ids, selection } = createDemoEdit()
    const symbol = { ...extractSymbol(doc, ids.banner), name: 'Offer' }
    const { nodeId } = placeSymbol(doc, selection, ids.banner, symbol)
    expect(doc.getChildren('root')).toEqual([nodeId, ids.section])
    expect(doc.getSymbolRefId(nodeId!)).toBe(symbol.symbolId)
    expect(doc.getNodeName(nodeId!)).toBe('Offer')
    expect(selection.getState().nodeIds).toEqual([nodeId])
    stepHistory(doc, 'undo')
    expect(doc.getChildren('root')).toEqual([ids.banner, ids.section])
  })

  it('holds what the component held, without loading the symbol', () => {
    const { doc, ids, selection } = createDemoEdit()
    const symbol = { ...extractSymbol(doc, ids.section), name: 'Cards' }
    placeSymbol(doc, selection, ids.section, symbol)
    const content = doc.getSymbolPageDoc(symbol.symbolId)!
    const [section] = content.getChildren('root')
    expect(content.getNodeType(section!)).toBe('section')
    expect(content.getChildren(`${section}:content`)).toHaveLength(2)
  })

  it('takes along what changed since the component was extracted', () => {
    const { doc, ids, selection } = createDemoEdit()
    const symbol = { ...extractSymbol(doc, ids.section), name: 'Cards' }
    doc.deleteNode(ids.first)
    placeSymbol(doc, selection, ids.section, symbol)
    const content = doc.getSymbolPageDoc(symbol.symbolId)!
    const [section] = content.getChildren('root')
    expect(content.getChildren(`${section}:content`)).toHaveLength(1)
  })

  it('changes nothing once the component is gone', () => {
    const { doc, ids, selection } = createDemoEdit()
    const symbol = { ...extractSymbol(doc, ids.banner), name: 'Offer' }
    removeNodes(doc, selection, [ids.banner])
    expect(placeSymbol(doc, selection, ids.banner, symbol)).toEqual({
      nodeId: null,
    })
    expect(doc.getChildren('root')).toEqual([ids.section])
  })
})

describe('unlinkSymbol', () => {
  it('puts what the symbol holds in its place as one undo step and selects it', () => {
    const { doc, ids } = createSymbolDocument()
    const selection = createSelectionStore()
    expect(nodeCommands(doc, [ids.symbolRef], null).unlinksSymbol).toBe(true)
    const { nodeIds } = unlinkSymbol(doc, selection, ids.symbolRef)
    expect(doc.getChildren('root')).toEqual(nodeIds)
    expect(nodeIds.map((id) => doc.getNodeType(id))).toEqual(['banner'])
    expect(selection.getState().nodeIds).toEqual(nodeIds)
    stepHistory(doc, 'undo')
    expect(doc.getChildren('root')).toEqual([ids.symbolRef])
  })

  it('refuses components, unknown nodes and a symbol that has not loaded', () => {
    const { doc, ids, selection } = createDemoEdit()
    const missing = doc.addSymbolRef('root', 'not-loaded')
    const refuses = (id: string) =>
      refusal(() => unlinkSymbol(doc, selection, id))
    expect(refuses(ids.banner)).toBe('rejected')
    expect(refuses(missing)).toBe('rejected')
    expect(refuses('missing')).toBe('not_found')
  })
})
