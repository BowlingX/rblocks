import { beforeEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { createPageDocument } from '#cms'
import { testRegistry } from '#cms/__tests__/fixtures.js'

import { convertNodeToSymbol } from './convert-node-to-symbol.js'

interface CreateSymbolCall {
  symbolId: string
  symbolDoc: Y.Doc
  name: string
  slug: string
}

function deferredCreateSymbol() {
  const { promise: gate, resolve, reject } = Promise.withResolvers<void>()
  const calls: CreateSymbolCall[] = []
  return {
    calls,
    resolve,
    reject,
    createSymbol: async (input: CreateSymbolCall) => {
      calls.push(input)
      await gate
    },
  }
}

describe('convertNodeToSymbol', () => {
  let doc: ReturnType<typeof createPageDocument<typeof testRegistry>>
  let textId: string

  beforeEach(() => {
    doc = createPageDocument({ ydoc: new Y.Doc(), registry: testRegistry })
    textId = doc.addNode('root', 'text', { content: 'Hello' })
  })

  it('keeps the shared document untouched until the mutation resolves', async () => {
    const mutation = deferredCreateSymbol()
    const pending = convertNodeToSymbol(doc, mutation.createSymbol, {
      nodeId: textId,
      name: 'Header',
    })
    await Promise.resolve()

    expect(doc.getNode(textId)).not.toBeNull()
    expect(doc.getSymbolIds()).toHaveLength(0)
    expect(mutation.calls).toHaveLength(1)
    expect(mutation.calls[0]!.name).toBe('Header')
    expect(mutation.calls[0]!.slug).toBe('header')

    mutation.resolve()
    await pending
  })

  it('swaps the node for a symbol ref after the mutation resolves', async () => {
    const mutation = deferredCreateSymbol()
    const pending = convertNodeToSymbol(doc, mutation.createSymbol, {
      nodeId: textId,
      name: 'Header',
    })
    mutation.resolve()
    const refNodeId = await pending

    const { symbolId, symbolDoc } = mutation.calls[0]!
    expect(refNodeId).not.toBeNull()
    expect(doc.getNode(textId)).toBeNull()
    expect(doc.isSymbolRef(refNodeId!)).toBe(true)
    expect(doc.getSymbolRefId(refNodeId!)).toBe(symbolId)
    expect(doc.getNodeName(refNodeId!)).toBe('Header')
    expect(doc.getSymbolDoc(symbolId)).toBe(symbolDoc)

    const symbolPage = createPageDocument({
      ydoc: symbolDoc,
      registry: testRegistry,
    })
    const contentId = symbolPage.getChildren('root')[0]!
    expect(symbolPage.getNode(contentId)?.type).toBe('text')
    expect(symbolPage.getNodeProps(contentId)).toMatchObject({
      content: 'Hello',
    })
  })

  it('takes along what someone else changes while the mutation is in flight', async () => {
    const theirs = createPageDocument({
      ydoc: new Y.Doc(),
      registry: testRegistry,
    })
    Y.applyUpdate(theirs.ydoc, Y.encodeStateAsUpdate(doc.ydoc))
    const mutation = deferredCreateSymbol()
    const pending = convertNodeToSymbol(doc, mutation.createSymbol, {
      nodeId: textId,
      name: 'Header',
    })

    theirs.setNodeField(textId, 'content', 'Changed meanwhile')
    Y.applyUpdate(doc.ydoc, Y.encodeStateAsUpdate(theirs.ydoc))
    mutation.resolve()
    const refNodeId = await pending

    expect(doc.getChildren('root')).toEqual([refNodeId])
    const symbolPage = doc.getSymbolPageDoc(mutation.calls[0]!.symbolId)!
    const contentIds = symbolPage.getChildren('root')
    expect(contentIds).toHaveLength(1)
    expect(symbolPage.getNodeProps(contentIds[0]!)).toMatchObject({
      content: 'Changed meanwhile',
    })
  })

  it('leaves the document unchanged and rethrows when the mutation fails', async () => {
    const mutation = deferredCreateSymbol()
    const pending = convertNodeToSymbol(doc, mutation.createSymbol, {
      nodeId: textId,
      name: 'Header',
    })
    mutation.reject(new Error('boom'))

    await expect(pending).rejects.toThrow('boom')
    expect(doc.getNode(textId)).not.toBeNull()
    expect(doc.getSymbolIds()).toHaveLength(0)
    expect(doc.getChildren('root')).toEqual([textId])
  })

  it('skips the swap when the node is deleted while the mutation is in flight', async () => {
    const mutation = deferredCreateSymbol()
    const pending = convertNodeToSymbol(doc, mutation.createSymbol, {
      nodeId: textId,
      name: 'Header',
    })
    doc.deleteNode(textId)
    mutation.resolve()

    await expect(pending).resolves.toBeNull()
    expect(doc.getSymbolIds()).toHaveLength(0)
    expect(doc.getChildren('root')).toEqual([])
  })
})
