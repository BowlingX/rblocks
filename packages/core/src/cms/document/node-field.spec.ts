import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { createPageDocument, type SchemaRegistry } from '#cms'
import { defineComponent, field } from '#schema'

const boxSchema = defineComponent({
  type: 'box',
  props: field.object({
    padding: field.number(),
    layout: field.object({ gap: field.number() }).optional(),
  }),
  defaultValues: () => ({ padding: 8 }),
})

const registry = { box: boxSchema } satisfies SchemaRegistry

function setup() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  const nodeId = doc.addNode('root', 'box', {})
  return { doc, nodeId }
}

describe('getNodeField / setNodeField', () => {
  it('reads and writes top-level fields', () => {
    const { doc, nodeId } = setup()
    expect(doc.getNodeField(nodeId, 'padding')).toBe(8)
    doc.setNodeField(nodeId, 'padding', 24)
    expect(doc.getNodeField(nodeId, 'padding')).toBe(24)
  })

  it('creates missing intermediate objects on nested writes', () => {
    const { doc, nodeId } = setup()
    expect(doc.getNodeField(nodeId, 'layout.gap')).toBeUndefined()
    doc.setNodeField(nodeId, 'layout.gap', 12)
    expect(doc.getNodeField(nodeId, 'layout.gap')).toBe(12)
  })

  it('writes a bracketed segment as a literal key, the way the MCP checks read it', () => {
    const { doc, nodeId } = setup()
    doc.setNodeField(nodeId, 'layout.x[3]', 1)
    expect(Object.keys(doc.getNodeField(nodeId, 'layout') as object)).toEqual([
      'x[3]',
    ])
  })

  it('does not create intermediates on reads', () => {
    const { doc, nodeId } = setup()
    doc.getNodeField(nodeId, 'layout.gap')
    expect(doc.getNodeField(nodeId, 'layout')).toBeUndefined()
  })

  it('ignores writes for unknown nodes', () => {
    const { doc, nodeId } = setup()
    doc.setNodeField('missing-node', 'padding', 1)
    expect(doc.getNodeField(nodeId, 'padding')).toBe(8)
  })
})
