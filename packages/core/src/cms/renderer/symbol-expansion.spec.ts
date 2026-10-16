import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { defineComponent, field } from '#schema'

import {
  type PageDocument,
  type SchemaRegistry,
  createPageDocument,
} from '../document.js'
import { oversizedSymbols } from './symbol-expansion.js'

const registry = {
  text: defineComponent({
    type: 'text',
    props: field.object({ content: field.string() }),
    defaultValues: () => ({ content: '' }),
  }),
} satisfies SchemaRegistry

function pageWithSymbols(names: string[]) {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  const ids = names.map((name) => {
    const nodeId = doc.addNode('root', 'text', { content: name })
    return doc.createSymbolFromNode(nodeId).symbolId
  })
  for (const nodeId of doc.getChildren('root')) doc.deleteNode(nodeId)
  const symbolDoc = (id: string) => doc.getSymbolPageDoc(id)!
  return { doc, ids, symbolDoc }
}

function addRefs(
  target: PageDocument<SchemaRegistry>,
  symbolId: string,
  count: number,
) {
  for (let i = 0; i < count; i++) target.addSymbolRef('root', symbolId)
}

describe('oversizedSymbols', () => {
  it('skips a top-level symbol whose nested copies exceed the budget', () => {
    const { doc, ids, symbolDoc } = pageWithSymbols(['s1', 's2', 's3'])
    const [s1, s2, s3] = ids as [string, string, string]
    addRefs(symbolDoc(s1), s2, 10)
    addRefs(symbolDoc(s2), s3, 10)
    addRefs(doc, s1, 1)
    addRefs(doc, s3, 1)

    expect([...oversizedSymbols(doc, undefined, 100)]).toEqual([s1])
  })

  it('keeps every symbol while the whole page fits', () => {
    const { doc, ids, symbolDoc } = pageWithSymbols(['s1', 's2'])
    const [s1, s2] = ids as [string, string]
    addRefs(symbolDoc(s1), s2, 10)
    addRefs(doc, s1, 2)

    expect(oversizedSymbols(doc, undefined, 100).size).toBe(0)
  })

  it('counts a symbol cycle as deep as the canvas renders it', () => {
    const { doc, ids, symbolDoc } = pageWithSymbols(['a', 'b', 'c'])
    const [a, b, c] = ids as [string, string, string]
    addRefs(symbolDoc(a), b, 5)
    addRefs(symbolDoc(b), c, 5)
    addRefs(symbolDoc(c), a, 5)
    addRefs(doc, a, 1)

    expect([...oversizedSymbols(doc, undefined, 1000)]).toEqual([a])
  })
})
