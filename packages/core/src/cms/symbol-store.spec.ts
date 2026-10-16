import { beforeEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { testRegistry } from './__tests__/fixtures.js'
import {
  createPageDocument,
  type PageDocument,
  type SchemaRegistry,
} from './document.js'

type TestDoc = ReturnType<typeof createPageDocument<typeof testRegistry>>

function addSymbol(doc: PageDocument<SchemaRegistry>, content: string) {
  return doc.createSymbolFromNode(doc.addNode('root', 'text', { content }))
    .symbolId
}

describe('shared symbol store (flat registry)', () => {
  let root: TestDoc

  beforeEach(() => {
    root = createPageDocument({ ydoc: new Y.Doc(), registry: testRegistry })
  })

  it('resolves one shared instance per guid regardless of nesting (diamond)', () => {
    const a = addSymbol(root, 'A')
    const aDoc = root.getSymbolPageDoc(a)!
    const c = addSymbol(aDoc, 'C')
    root.addSymbolRef('root', c)

    expect(root.getSymbolPageDoc(c)).not.toBeNull()
    expect(root.getSymbolPageDoc(c)).toBe(aDoc.getSymbolPageDoc(c))
    expect(root.getSymbolDoc(c)).toBe(aDoc.getSymbolDoc(c))
  })

  it('hoists transitively-referenced symbols into the flat room store', () => {
    const a = addSymbol(root, 'A')
    const aDoc = root.getSymbolPageDoc(a)!
    const b = addSymbol(aDoc, 'B')
    const bDoc = root.getSymbolPageDoc(b)!
    const c = addSymbol(bDoc, 'C')

    expect(root.getSymbolIds().toSorted()).toEqual([a, b, c].toSorted())
    expect(root.getSymbolPageDoc(c)).not.toBeNull()
  })

  it('blocks self-reference by documentId even when the room guid differs', () => {
    const topLevel = createPageDocument({
      ydoc: new Y.Doc(),
      registry: testRegistry,
      documentId: 'symbol-self',
    })

    expect(topLevel.documentId).toBe('symbol-self')
    expect(() => topLevel.addSymbolRef('root', 'symbol-self')).toThrow(
      'Cannot reference a symbol within itself',
    )
  })

  it('does not embed the room document itself when a cycle refers back (A↔B)', () => {
    const bSource = new Y.Doc({ guid: 'symbol-b' })
    const bDoc = createPageDocument({
      ydoc: bSource,
      registry: testRegistry,
      documentId: 'symbol-b',
    })
    bDoc.addNode('root', 'text', { content: 'B' })
    bDoc.addSymbolRef('root', 'symbol-a')
    const bState = Y.encodeStateAsUpdate(bSource)

    const a = createPageDocument({
      ydoc: new Y.Doc(),
      registry: testRegistry,
      documentId: 'symbol-a',
    })
    a.addSymbolRef('root', 'symbol-b')
    Y.applyUpdate(a.getSymbolDoc('symbol-b')!, bState)

    expect(a.getSymbolIds()).toContain('symbol-b')
    expect(a.getSymbolIds()).not.toContain('symbol-a')
  })

  it('registers a referenced symbol added to a nested symbol after the fact', () => {
    const a = addSymbol(root, 'A')
    const aDoc = root.getSymbolPageDoc(a)!
    aDoc.addSymbolRef('root', 'symbol-standalone')

    expect(root.getSymbolIds()).toContain('symbol-standalone')
  })
})

function sync(from: Y.Doc, to: Y.Doc) {
  Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)))
}

function makeDoc() {
  const ydoc = new Y.Doc()
  return { ydoc, doc: createPageDocument({ ydoc, registry: testRegistry }) }
}

describe('symbols map across peers', () => {
  it('leaves a live page doc after a concurrent set on two peers', () => {
    const source = makeDoc()
    source.doc.addNode('root', 'text', { content: 'A' })
    const content = Y.encodeStateAsUpdate(source.ydoc)
    const a = makeDoc()
    const b = makeDoc()
    sync(a.ydoc, b.ydoc)

    const peers = [a, b]
    for (const { doc } of peers) {
      doc.addSymbolRef('root', 'symbol-shared')
      Y.applyUpdate(doc.getSymbolDoc('symbol-shared')!, content)
    }

    sync(a.ydoc, b.ydoc)
    sync(b.ydoc, a.ydoc)

    for (const { doc } of peers) {
      const symbolDoc = doc.getSymbolDoc('symbol-shared')!
      Y.applyUpdate(symbolDoc, content)
      expect(doc.getSymbolPageDoc('symbol-shared')?.ydoc).toBe(symbolDoc)
    }
  })
})
