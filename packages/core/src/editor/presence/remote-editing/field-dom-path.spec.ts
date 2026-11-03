import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { createPageDocument, type SchemaRegistry } from '#cms'
import { defineComponent, field } from '#schema'

import { fieldDomPath, fieldIndexPath } from './field-dom-path.js'

function pm(text: string) {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  }
}

const grid = defineComponent({
  type: 'grid',
  props: field.object({
    content: field.richtext({ label: 'Content' }),
    items: field.array(
      field.object({ quote: field.richtext({ label: 'Quote' }) }),
      { label: 'Items' },
    ),
  }),
  defaultValues: () => ({ items: [] }),
})

const registry = { grid } satisfies SchemaRegistry

function makeDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry })
  const nodeId = doc.addNode('root', 'grid', {
    items: [{ quote: pm('first') }, { quote: pm('second') }],
  })
  return { doc, nodeId }
}

describe('fieldDomPath', () => {
  it('passes paths without array segments through unchanged', () => {
    const { doc, nodeId } = makeDoc()
    expect(fieldDomPath(doc, nodeId, 'content')).toBe('content')
  })

  it('rewrites array indices to the stable item id', () => {
    const { doc, nodeId } = makeDoc()
    const props = doc.getNodeProps(nodeId) as unknown as {
      items: { __id: string }[]
    }
    const secondId = props.items[1]!.__id
    expect(fieldDomPath(doc, nodeId, 'items.1.quote')).toBe(
      `items.${secondId}.quote`,
    )
  })

  it('yields null for an out-of-range index', () => {
    const { doc, nodeId } = makeDoc()
    expect(fieldDomPath(doc, nodeId, 'items.5.quote')).toBeNull()
  })

  it('yields null for an unknown node', () => {
    const { doc } = makeDoc()
    expect(fieldDomPath(doc, 'missing', 'items.0.quote')).toBeNull()
  })
})

describe('fieldIndexPath', () => {
  it('rewrites item ids back to their index and keeps index paths', () => {
    const { doc, nodeId } = makeDoc()
    const domPath = fieldDomPath(doc, nodeId, 'items.1.quote')!
    expect(fieldIndexPath(doc, nodeId, domPath)).toBe('items.1.quote')
    expect(fieldIndexPath(doc, nodeId, 'items.1.quote')).toBe('items.1.quote')
    expect(fieldIndexPath(doc, nodeId, 'content')).toBe('content')
  })

  it('yields null for an item or node that is gone', () => {
    const { doc, nodeId } = makeDoc()
    expect(fieldIndexPath(doc, nodeId, 'items.gone.quote')).toBeNull()
    expect(fieldIndexPath(doc, 'missing', 'content')).toBeNull()
  })
})
