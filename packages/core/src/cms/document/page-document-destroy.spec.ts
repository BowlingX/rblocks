import { describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import { deepObserverCount } from '#yjs/__tests__/observers.js'

import { testRegistry } from '../__tests__/fixtures.js'
import { createPageDocument } from './create-page-document.js'

function setup() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })
  return { ydoc, doc }
}

describe('PageDocument destroy', () => {
  it('silences the destroyed document while another one on the same Y.Doc keeps working', () => {
    const { ydoc, doc: a } = setup()
    const b = createPageDocument({ ydoc, registry: testRegistry })
    const observer = vi.fn()
    a.tree.observe(observer)

    a.destroy()
    b.addNode('root', 'text', { content: 'x' })

    expect(observer).not.toHaveBeenCalled()
    expect(a.undoManager.undoStack).toHaveLength(0)
    expect(b.undoManager.undoStack).toHaveLength(1)
    expect(b.getChildren('root')).toHaveLength(1)
  })

  it('stops indexing references', () => {
    const { ydoc, doc: a } = setup()
    const b = createPageDocument({ ydoc, registry: testRegistry })

    a.destroy()
    b.addSymbolRef('root', 'sym-1')

    expect(b.references.ids('symbol')).toEqual(['sym-1'])
    expect(a.references.ids('symbol')).toEqual([])
  })

  it('destroys the symbol page documents it owns', () => {
    const { doc } = setup()
    const textId = doc.addNode('root', 'text', { content: 'Hi' })
    const { symbolId } = doc.createSymbolFromNode(textId)
    const structure = doc.getSymbolDoc(symbolId)!.getMap('structure')
    expect(doc.symbolDocs()).toHaveLength(1)
    expect(deepObserverCount(structure)).toBeGreaterThan(0)

    doc.destroy()

    expect(doc.symbolDocs()).toEqual([])
    expect(deepObserverCount(structure)).toBe(0)
  })

  it('does not open a symbol page document that becomes ready after destroy', () => {
    const { doc } = setup()
    doc.addSymbolRef('root', 'later')
    const later = doc.getSymbolDoc('later')!
    expect(doc.symbolDocs()).toEqual([])

    doc.destroy()
    later.getMap('structure').set('root', new Y.Map())

    expect(doc.symbolDocs()).toEqual([])
  })

  it('tears down the page document of a replaced symbol doc', () => {
    const { ydoc, doc } = setup()
    const textId = doc.addNode('root', 'text', { content: 'Hi' })
    const { symbolId } = doc.createSymbolFromNode(textId)
    const oldStructure = doc.getSymbolDoc(symbolId)!.getMap('structure')
    expect(deepObserverCount(oldStructure)).toBeGreaterThan(0)

    ydoc.getMap<Y.Doc>('symbols').set(symbolId, new Y.Doc({ guid: symbolId }))

    expect(deepObserverCount(oldStructure)).toBe(0)
  })

  it('leaves no observers on the symbol doc after unlinkSymbol', () => {
    const { doc } = setup()
    const textId = doc.addNode('root', 'text', { content: 'Hi' })
    const { symbolId, refNodeId } = doc.createSymbolFromNode(textId)
    const structure = doc.getSymbolDoc(symbolId)!.getMap('structure')
    const before = deepObserverCount(structure)

    doc.unlinkSymbol(refNodeId)

    expect(deepObserverCount(structure)).toBe(before)
  })

  it('is disposable and tolerates a second destroy', () => {
    const ydoc = new Y.Doc()
    const structure = ydoc.getMap('structure')
    const values = ydoc.getMap('values')
    {
      using doc = createPageDocument({ ydoc, registry: testRegistry })
      doc.addNode('root', 'text', { content: 'Hi' })
      expect(deepObserverCount(structure)).toBeGreaterThan(0)
    }
    expect(deepObserverCount(structure)).toBe(0)
    expect(deepObserverCount(values)).toBe(0)

    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const doc = createPageDocument({ ydoc, registry: testRegistry })
    doc.destroy()
    doc.destroy()
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })

  it('refuses structure writes once destroyed', () => {
    const { ydoc, doc } = setup()
    const first = doc.addNode('root', 'text', { content: 'a' })
    doc.destroy()

    expect(() => doc.addNode('root', 'text', { content: 'b' })).toThrow(
      'Ytree is destroyed',
    )
    expect(() => doc.deleteNode(first)).toThrow('Ytree is destroyed')
    expect(ydoc.getMap('structure').has(first)).toBe(true)
  })
})
