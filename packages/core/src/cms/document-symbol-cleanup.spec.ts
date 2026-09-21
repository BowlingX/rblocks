import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { testRegistry } from './__tests__/fixtures.js'
import { createPageDocument, restorePageContent } from './document.js'

type TestDoc = ReturnType<typeof createPageDocument<typeof testRegistry>>
type SymbolRefReader = Pick<
  TestDoc,
  'getAllNodeIds' | 'isSymbolRef' | 'getSymbolRefId'
>

function makeDoc() {
  const ydoc = new Y.Doc()
  return { ydoc, doc: createPageDocument({ ydoc, registry: testRegistry }) }
}

function addSymbol(doc: TestDoc, content: string) {
  return doc.createSymbolFromNode(doc.addNode('root', 'text', { content }))
    .symbolId
}

function sync(from: Y.Doc, to: Y.Doc) {
  Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)))
}

function makePeers() {
  const a = makeDoc()
  const symbolId = addSymbol(a.doc, 'A')
  const content = Y.encodeStateAsUpdate(a.doc.getSymbolDoc(symbolId)!)
  const b = makeDoc()
  sync(a.ydoc, b.ydoc)
  return { a, b, symbolId, content }
}

function refsTo(doc: SymbolRefReader, symbolId: string) {
  return [...doc.getAllNodeIds()].filter(
    (id) => doc.isSymbolRef(id) && doc.getSymbolRefId(id) === symbolId,
  )
}

describe('removeSymbolRefs', () => {
  it('removes every ref to the symbol and drops it from the symbols map, keeping others', () => {
    const { doc } = makeDoc()
    const a = addSymbol(doc, 'A')
    const b = addSymbol(doc, 'B')
    doc.addSymbolRef('root', a)

    expect(doc.getSymbolIds().toSorted()).toEqual([a, b].toSorted())

    const removed = doc.removeSymbolRefs(a)

    expect(removed).toHaveLength(2)
    expect(doc.getSymbolIds()).toEqual([b])
    expect(refsTo(doc, a)).toHaveLength(0)
    expect(refsTo(doc, b)).toHaveLength(1)
  })

  it('survives a from-binary round trip with an empty registry (worker path)', () => {
    const { ydoc: source, doc: authoring } = makeDoc()
    const a = addSymbol(authoring, 'A')

    const target = new Y.Doc()
    Y.applyUpdate(target, Y.encodeStateAsUpdate(source))
    const doc = createPageDocument({ ydoc: target, registry: {} })

    doc.removeSymbolRefs(a)

    expect(doc.getSymbolIds()).not.toContain(a)
    expect(refsTo(doc, a)).toHaveLength(0)
  })

  it('sees refs added earlier in the same open transaction', () => {
    const { ydoc, doc } = makeDoc()
    const a = addSymbol(doc, 'A')

    ydoc.transact(() => {
      doc.addSymbolRef('root', a)
      doc.removeSymbolRefs(a)
    }, 'local')

    expect(refsTo(doc, a)).toHaveLength(0)
    expect(doc.getSymbolIds()).not.toContain(a)
  })
})

describe('symbols map repair', () => {
  it('keeps an unreferenced entry until removeSymbolRefs drops it', () => {
    const { ydoc, doc } = makeDoc()

    ydoc
      .getMap('symbols')
      .set('stray-symbol', new Y.Doc({ guid: 'stray-symbol' }))
    expect(doc.getSymbolIds()).toContain('stray-symbol')

    doc.removeSymbolRefs('stray-symbol')
    expect(doc.getSymbolIds()).not.toContain('stray-symbol')
  })

  it('restores the entry when a prune races a concurrent add', () => {
    const { a, b, symbolId } = makePeers()
    for (const nodeId of refsTo(a.doc, symbolId)) a.doc.deleteNode(nodeId)
    sync(a.ydoc, b.ydoc)

    b.doc.addSymbolRef('root', symbolId)
    a.doc.removeSymbolRefs(symbolId)
    sync(a.ydoc, b.ydoc)

    expect(b.doc.getSymbolIds()).toContain(symbolId)

    sync(b.ydoc, a.ydoc)

    expect(a.doc.getSymbolIds()).toContain(symbolId)
  })

  it('leaves a live page doc after a concurrent set on two peers', () => {
    const { a, b, symbolId, content } = makePeers()
    const peers = [a, b]
    for (const { doc } of peers) {
      doc.removeSymbolRefs(symbolId)
      doc.addSymbolRef('root', symbolId)
      Y.applyUpdate(doc.getSymbolDoc(symbolId)!, content)
    }

    sync(a.ydoc, b.ydoc)
    sync(b.ydoc, a.ydoc)

    for (const { doc } of peers) {
      const symbolDoc = doc.getSymbolDoc(symbolId)!
      Y.applyUpdate(symbolDoc, content)
      expect(doc.getSymbolPageDoc(symbolId)?.ydoc).toBe(symbolDoc)
    }
  })
})

describe('onSymbolRemoved', () => {
  it('fires with the symbolId when a symbol is removed from the symbols map', () => {
    const { ydoc, doc } = makeDoc()
    const a = addSymbol(doc, 'A')
    const b = addSymbol(doc, 'B')
    const removed: string[] = []
    doc.onSymbolRemoved((id) => removed.push(id))

    ydoc.getMap('symbols').delete(a)

    expect(removed).toEqual([a])
    expect(removed).not.toContain(b)
  })

  it('stops firing after offSymbolRemoved', () => {
    const { ydoc, doc } = makeDoc()
    const a = addSymbol(doc, 'A')
    const removed: string[] = []
    const cb = (id: string) => removed.push(id)
    doc.onSymbolRemoved(cb)
    doc.offSymbolRemoved(cb)

    ydoc.getMap('symbols').delete(a)

    expect(removed).toEqual([])
  })
})

describe('restorePageContent', () => {
  it('strips refs to deleted symbols and re-establishes live ones', () => {
    const { ydoc: sourceYdoc, doc: source } = makeDoc()
    const live = addSymbol(source, 'Live')
    const deleted = addSymbol(source, 'Deleted')

    const target = new Y.Doc()
    restorePageContent(target, sourceYdoc, [deleted])

    const page = createPageDocument({ ydoc: target, registry: {} })
    expect(refsTo(page, live)).toHaveLength(1)
    expect(page.getSymbolIds()).toContain(live)
    expect(refsTo(page, deleted)).toHaveLength(0)
    expect(page.getSymbolIds()).not.toContain(deleted)
  })

  it('without flagging the deleted id, attaching re-references the orphan (the bug)', () => {
    const { ydoc: sourceYdoc, doc: source } = makeDoc()
    const deleted = addSymbol(source, 'Deleted')

    const target = new Y.Doc()
    restorePageContent(target, sourceYdoc, [])

    const page = createPageDocument({ ydoc: target, registry: {} })
    expect(page.getSymbolIds()).toContain(deleted)
  })
})
