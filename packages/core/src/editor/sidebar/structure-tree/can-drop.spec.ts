import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { NODE_TYPE_SLOT, createPageDocument } from '#cms'

import { testRegistry } from '../../../cms/__tests__/fixtures.js'
import { canDropOnNode } from './can-drop.js'

function setup() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: testRegistry })
  const containerId = doc.addNode('root', 'container', { padding: 0 })
  const textId = doc.addNode('root', 'text', { content: '' })
  return { doc, containerId, textId }
}

describe('canDropOnNode', () => {
  it('only accepts drops inside a slot node', () => {
    const { doc, containerId } = setup()
    const slot = { id: `${containerId}:content`, type: NODE_TYPE_SLOT }
    expect(canDropOnNode(doc, slot, 'before', null)).toBe(false)
    expect(canDropOnNode(doc, slot, 'inside', null)).toBe(true)
  })

  it('rejects dropping inside a component without slots', () => {
    const { doc, textId } = setup()
    const text = { id: textId, type: 'text' }
    expect(canDropOnNode(doc, text, 'inside', null)).toBe(false)
    expect(canDropOnNode(doc, text, 'after', null)).toBe(true)
  })

  it('applies the slot type restrictions of the target', () => {
    const { doc, containerId } = setup()
    const container = { id: containerId, type: 'container' }
    expect(canDropOnNode(doc, container, 'inside', 'text')).toBe(true)
    expect(canDropOnNode(doc, container, 'inside', 'twoColumns')).toBe(false)
  })
})
