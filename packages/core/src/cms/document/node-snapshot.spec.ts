import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { defineComponent, field } from '#schema'

import { testRegistry, textSchema } from '../__tests__/fixtures.js'
import { type SchemaRegistry, createPageDocument } from '../document.js'
import { decodeNodeSnapshot } from './node-snapshot.js'

const card = defineComponent({
  type: 'card',
  props: field.object({
    body: field.richtext({ label: 'Body' }),
    items: field.array(field.object({ label: field.string() }), {
      label: 'Items',
    }),
  }),
  slots: { content: { label: 'Content' } },
})

const registry = { card, text: textSchema } satisfies SchemaRegistry

function paragraph(text: string) {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  }
}

function copiedCard() {
  const source = createPageDocument({ ydoc: new Y.Doc(), registry })
  const cardId = source.addNode('root', 'card', {
    body: paragraph('Hello'),
    items: [{ label: 'one' }],
  })
  source.addNode(`${cardId}:content`, 'text', { content: 'inner' })
  return { cardId, snapshot: decodeNodeSnapshot(source.copyNode(cardId))! }
}

describe('node snapshots', () => {
  it('pastes a node with its rich text, list items and children into another document', () => {
    const { cardId, snapshot } = copiedCard()
    const target = createPageDocument({ ydoc: new Y.Doc(), registry })
    const existing = target.addNode('root', 'text', { content: 'first' })

    const pastedId = target.pasteNode(snapshot, existing, 'after')

    expect(pastedId).not.toBe(cardId)
    expect(target.getChildren('root')).toEqual([existing, pastedId])
    const props = target.getNodeProps(pastedId) as unknown as {
      body: { toString(): string }
      items: { label: string }[]
    }
    expect(props.body.toString()).toContain('Hello')
    expect(props.items.map((item) => item.label)).toEqual(['one'])
    const [child] = target.getChildren(`${pastedId}:content`)
    expect(target.getNodeProps(child!)).toMatchObject({ content: 'inner' })
  })

  it('appends to the top level when pasted inside the root', () => {
    const { snapshot } = copiedCard()
    const target = createPageDocument({ ydoc: new Y.Doc(), registry })
    const existing = target.addNode('root', 'text', { content: 'first' })

    const pastedId = target.pasteNode(snapshot, 'root', 'inside')

    expect(target.getChildren('root')).toEqual([existing, pastedId])
  })

  it('refuses a snapshot whose component types the target registry lacks', () => {
    const { snapshot } = copiedCard()
    const target = createPageDocument({
      ydoc: new Y.Doc(),
      registry: { text: textSchema },
    })

    expect(target.canPasteNode(snapshot, 'root', 'inside')).toBe(false)
    expect(() => target.pasteNode(snapshot, 'root', 'inside')).toThrow(
      'Cannot paste "card"',
    )
  })

  it('refuses a symbol reference into the symbol it points at', () => {
    const source = createPageDocument({
      ydoc: new Y.Doc(),
      registry: testRegistry,
    })
    const refId = source.addSymbolRef('root', 'symbol-a')
    const snapshot = decodeNodeSnapshot(source.copyNode(refId))!

    const symbol = createPageDocument({
      ydoc: new Y.Doc(),
      registry: testRegistry,
      documentId: 'symbol-a',
    })
    const page = createPageDocument({
      ydoc: new Y.Doc(),
      registry: testRegistry,
    })

    expect(symbol.canPasteNode(snapshot, 'root', 'inside')).toBe(false)
    expect(page.canPasteNode(snapshot, 'root', 'inside')).toBe(true)
  })
})
