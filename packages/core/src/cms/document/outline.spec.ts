import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { testRegistry } from '../__tests__/fixtures.js'
import {
  type PageDocument,
  createPageDocument,
} from './create-page-document.js'
import {
  canDropNodes,
  canDropOnNode,
  dropTargetsFor,
  dropTargetsForNodes,
  isSelectableNode,
  outlineNode,
  outlineRows,
} from './outline.js'
import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from './types.js'

type Doc = PageDocument<SchemaRegistry>

function containerAndText() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: testRegistry })
  const container = doc.addNode('root', 'container', { padding: 0 })
  const slot = `${container}:content`
  const inner = doc.addNode(slot, 'text', { content: 'inner' })
  const text = doc.addNode('root', 'text', { content: '' })
  return { doc, container, slot, inner, text }
}

describe('outlineRows', () => {
  it('lists every node depth first with its parent and position', () => {
    const { doc, container, slot, inner, text } = containerAndText()
    const root = doc.tree.getRootId()

    const rows = outlineRows(doc).map(({ id, parentId, kind, order }) => ({
      id,
      parentId,
      kind,
      order,
    }))

    expect(rows).toEqual([
      { id: container, parentId: root, kind: 'component', order: 0 },
      { id: slot, parentId: container, kind: 'slot', order: 0 },
      { id: inner, parentId: slot, kind: 'component', order: 0 },
      { id: text, parentId: root, kind: 'component', order: 1 },
    ])
  })

  it('lets only slots or slotted components hold children', () => {
    const { doc, container, slot, text } = containerAndText()
    const byId = new Map(outlineRows(doc).map((row) => [row.id, row]))

    expect(byId.get(container)?.canHaveChildren).toBe(true)
    expect(byId.get(slot)?.canHaveChildren).toBe(true)
    expect(byId.get(text)?.canHaveChildren).toBe(false)
  })

  it('labels a node by its name, else its slot, symbol or component type', () => {
    const { doc, container, slot, text } = containerAndText()
    doc.setNodeName(text, 'Intro')
    const symbol = doc.addSymbolRef('root', crypto.randomUUID())
    const labels = new Map(
      outlineRows(doc).map((row) => [row.id, row.labelKey]),
    )

    expect(labels.get(text)).toEqual({ kind: 'text', text: 'Intro' })
    expect(labels.get(container)).toEqual({ kind: 'text', text: 'container' })
    expect(labels.get(slot)).toEqual({ kind: 'slot', slotName: 'content' })
    expect(labels.get(symbol)).toEqual({ kind: 'symbol' })
  })
})

describe('isSelectableNode', () => {
  it('treats slots and the root as structural', () => {
    const { doc, container, slot } = containerAndText()
    expect(isSelectableNode(doc, container)).toBe(true)
    expect(isSelectableNode(doc, slot)).toBe(false)
    expect(isSelectableNode(doc, 'root')).toBe(false)
  })
})

describe('outlineNode', () => {
  it('reads the parent row and the kind of the given type', () => {
    const { doc, container, slot } = containerAndText()

    expect(outlineNode(doc, slot, NODE_TYPE_SLOT)).toEqual({
      id: slot,
      parentId: container,
      kind: 'slot',
    })
    expect(outlineNode(doc, container, 'container').kind).toBe('component')
  })
})

describe('canDropOnNode', () => {
  it('only accepts drops inside a slot node', () => {
    const { doc, slot } = containerAndText()
    const target = { id: slot, type: NODE_TYPE_SLOT }
    expect(canDropOnNode(doc, target, 'before', null)).toBe(false)
    expect(canDropOnNode(doc, target, 'inside', null)).toBe(true)
  })

  it('rejects dropping inside a component without slots', () => {
    const { doc, text } = containerAndText()
    const target = { id: text, type: 'text' }
    expect(canDropOnNode(doc, target, 'inside', null)).toBe(false)
    expect(canDropOnNode(doc, target, 'after', null)).toBe(true)
  })

  it('applies the slot type restrictions of the target', () => {
    const { doc, container } = containerAndText()
    const target = { id: container, type: 'container' }
    expect(canDropOnNode(doc, target, 'inside', 'text')).toBe(true)
    expect(canDropOnNode(doc, target, 'inside', 'twoColumns')).toBe(false)
  })
})

describe('dropTargetsForNodes', () => {
  it('offers every allowed position outside the dragged node', () => {
    const { doc, container, slot, inner, text } = containerAndText()

    expect(dropTargetsForNodes(doc, [text])).toEqual([
      { targetId: container, position: 'before' },
      { targetId: container, position: 'inside' },
      { targetId: container, position: 'after' },
      { targetId: slot, position: 'inside' },
      { targetId: inner, position: 'before' },
      { targetId: inner, position: 'after' },
    ])
  })

  it('leaves out the subtree of a dragged node', () => {
    const { doc, container, text } = containerAndText()

    expect(dropTargetsForNodes(doc, [container])).toEqual([
      { targetId: text, position: 'before' },
      { targetId: text, position: 'after' },
    ])
  })

  it('keeps a type out of slots that do not allow it', () => {
    const { doc, container, text } = containerAndText()
    const columns = doc.addNode('root', 'twoColumns', { gap: 'medium' })

    expect(dropTargetsForNodes(doc, [columns])).toEqual([
      { targetId: container, position: 'before' },
      { targetId: container, position: 'after' },
      { targetId: text, position: 'before' },
      { targetId: text, position: 'after' },
    ])
  })

  it('offers only what accepts every dragged node', () => {
    const { doc, container, text } = containerAndText()
    const columns = doc.addNode('root', 'twoColumns', { gap: 'medium' })

    expect(dropTargetsForNodes(doc, [text, columns])).toEqual([
      { targetId: container, position: 'before' },
      { targetId: container, position: 'after' },
    ])
  })

  it('offers nothing for a slot or a missing node', () => {
    const { doc, slot } = containerAndText()

    expect(dropTargetsForNodes(doc, [slot])).toEqual([])
    expect(dropTargetsForNodes(doc, ['missing'])).toEqual([])
    expect(dropTargetsForNodes(doc, [])).toEqual([])
  })
})

function bruteForceTargets(doc: Doc, types: readonly string[]) {
  return outlineRows(doc).flatMap(({ id }) => {
    const target = { id, type: doc.getNodeType(id)! }
    return (['before', 'inside', 'after'] as const)
      .filter((position) =>
        types.every((type) => canDropOnNode(doc, target, position, type)),
      )
      .map((position) => ({ targetId: id, position }))
  })
}

function mixedDocument() {
  const { doc, container, slot } = containerAndText()
  const columns = doc.addNode('root', 'twoColumns', { gap: 'medium' })
  doc.addNode(`${columns}:left`, 'stack', { gap: 0 })
  doc.addNode(slot, 'stack', { gap: 0 })
  const symbolHost = doc.addNode('root', 'symbolSlot', {})
  doc.addSymbolRef(`${symbolHost}:content`, crypto.randomUUID())
  return { doc, container, columns }
}

describe('dropTargetsFor', () => {
  it('places new component types anywhere their slots allow', () => {
    const { doc, container, slot, inner, text } = containerAndText()

    expect(dropTargetsFor(doc, { types: ['stack'] })).toEqual([
      { targetId: container, position: 'before' },
      { targetId: container, position: 'inside' },
      { targetId: container, position: 'after' },
      { targetId: slot, position: 'inside' },
      { targetId: inner, position: 'before' },
      { targetId: inner, position: 'after' },
      { targetId: text, position: 'before' },
      { targetId: text, position: 'after' },
    ])
  })

  it('leaves out the subtrees of excluded nodes', () => {
    const { doc, container, text } = containerAndText()

    expect(
      dropTargetsFor(doc, { types: ['stack'], exclude: [container] }),
    ).toEqual([
      { targetId: text, position: 'before' },
      { targetId: text, position: 'after' },
    ])
  })

  it('treats repeated types as one and offers nothing without types', () => {
    const { doc } = containerAndText()

    expect(dropTargetsFor(doc, { types: ['text', 'text'] })).toEqual(
      dropTargetsFor(doc, { types: ['text'] }),
    )
    expect(dropTargetsFor(doc, { types: [] })).toEqual([])
  })

  it.each([
    [['text']],
    [['stack']],
    [['twoColumns']],
    [['text', 'twoColumns']],
    [[NODE_TYPE_SYMBOL_REF]],
  ])('matches asking every row for %j one by one', (types) => {
    const { doc } = mixedDocument()

    expect(dropTargetsFor(doc, { types })).toEqual(
      bruteForceTargets(doc, types),
    )
  })
})

describe('canDropNodes', () => {
  it('agrees with every listed drop target and rejects the rest', () => {
    const { doc, container, slot, inner, text } = containerAndText()
    const listed = dropTargetsForNodes(doc, [text])
    for (const nodeId of [container, slot, inner, text]) {
      for (const position of ['before', 'inside', 'after'] as const) {
        expect(canDropNodes(doc, [text], { nodeId, position })).toBe(
          listed.some(
            (target) =>
              target.targetId === nodeId && target.position === position,
          ),
        )
      }
    }
  })

  it('takes a named slot and rejects drops into the dragged subtree', () => {
    const { doc, container, inner } = containerAndText()

    expect(
      canDropNodes(doc, [inner], {
        nodeId: container,
        position: 'inside',
        slotName: 'content',
      }),
    ).toBe(true)
    expect(
      canDropNodes(doc, [container], { nodeId: inner, position: 'after' }),
    ).toBe(false)
    expect(
      canDropNodes(doc, [], { nodeId: container, position: 'after' }),
    ).toBe(false)
  })
})
