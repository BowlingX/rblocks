import { describe, expect, it, vi } from 'vitest'

import type { PageDocument, SchemaRegistry } from '#cms'

import { NODE_TYPE_SYMBOL_REF } from '#cms'

import type { RegisteredIframe } from '../store.js'

import { getElementAtPoint } from '../utils.js'
import {
  type DragSourceNode,
  resolveDragLabel,
  resolvePointDragSource,
  resolveToolbarDragSource,
} from './resolve-drag-source.js'

vi.mock('../utils.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils.js')>()),
  getElementAtPoint: vi.fn(),
}))

const elementAtPoint = vi.mocked(getElementAtPoint)

const rect = { top: 10, left: 20, width: 100, height: 50 }

function iframeHosting(node: HTMLElement | null) {
  const doc = document.implementation.createHTMLDocument()
  if (node) doc.body.append(node)
  return new Map<string, RegisteredIframe>([
    [
      'if-1',
      {
        id: 'if-1',
        iframeRef: { current: { contentWindow: { document: doc } } },
      } as unknown as RegisteredIframe,
    ],
  ])
}

function node(nodeId: string) {
  const el = document.createElement('div')
  el.dataset['nodeId'] = nodeId
  return el
}

function docWithTypes(types: Record<string, string>) {
  return {
    ydoc: { guid: 'doc-1' },
    getNodeType: (id: string) => types[id] ?? null,
  } as unknown as PageDocument<SchemaRegistry>
}

const doc = docWithTypes({ 'node-1': 'hero' })

describe('resolveToolbarDragSource', () => {
  const selection = { nodeId: 'node-1', iframeId: 'if-1' }

  it('resolves the selected node and its schema type without a rect', () => {
    const source = resolveToolbarDragSource(
      doc,
      iframeHosting(node('node-1')),
      selection,
    )

    expect(source).toMatchObject({
      iframeId: 'if-1',
      nodeId: 'node-1',
      nodeType: 'hero',
    })
    expect(source?.rect).toBeUndefined()
  })

  it('returns null when nothing is selected', () => {
    expect(
      resolveToolbarDragSource(doc, iframeHosting(node('node-1')), {
        nodeId: null,
        iframeId: 'if-1',
      }),
    ).toBeNull()
  })

  it('returns null when the selected node is not in the iframe', () => {
    expect(
      resolveToolbarDragSource(doc, iframeHosting(node('other')), selection),
    ).toBeNull()
  })

  it('returns null when the node is not in the document', () => {
    expect(
      resolveToolbarDragSource(
        docWithTypes({}),
        iframeHosting(node('node-1')),
        selection,
      ),
    ).toBeNull()
  })
})

describe('resolvePointDragSource', () => {
  const surface = {
    transformedElementRef: { current: document.createElement('div') },
    iframes: new Map(),
  }
  const hit = {
    iframeId: 'if-1',
    nodeId: 'node-1',
    element: node('node-1'),
    rect,
  } as unknown as ReturnType<typeof getElementAtPoint>

  it('resolves the node under the pointer with its rect', () => {
    elementAtPoint.mockReturnValue(hit)

    expect(resolvePointDragSource(doc, surface, 5, 6)).toMatchObject({
      iframeId: 'if-1',
      nodeId: 'node-1',
      nodeType: 'hero',
      rect,
    })
  })

  it('returns null when the pointer hits nothing', () => {
    elementAtPoint.mockReturnValue(null)

    expect(resolvePointDragSource(doc, surface, 5, 6)).toBeNull()
  })

  it('returns null when the hit node is not in the document', () => {
    elementAtPoint.mockReturnValue(hit)

    expect(resolvePointDragSource(docWithTypes({}), surface, 5, 6)).toBeNull()
  })
})

describe('resolveDragLabel', () => {
  function makeDoc(stub: Record<string, unknown>) {
    return {
      getNodeName: () => null,
      getSymbolRefId: () => null,
      getSymbolName: () => null,
      registry: {},
      ...stub,
    } as unknown as PageDocument<SchemaRegistry>
  }

  const source: DragSourceNode = {
    iframeId: 'if-1',
    nodeId: 'node-1',
    nodeType: 'hero',
    element: document.createElement('div'),
  }

  it('prefers an explicit node name', () => {
    const doc = makeDoc({
      getNodeName: () => 'Hero banner',
      registry: { hero: { displayLabel: 'Hero' } },
    })

    expect(resolveDragLabel(doc, source, 'Symbol')).toBe('Hero banner')
  })

  it('falls back to the schema display label', () => {
    const doc = makeDoc({ registry: { hero: { displayLabel: 'Hero' } } })

    expect(resolveDragLabel(doc, source, 'Symbol')).toBe('Hero')
  })

  it('falls back to the raw node type when unregistered', () => {
    expect(resolveDragLabel(makeDoc({}), source, 'Symbol')).toBe('hero')
  })

  it('uses the symbol name for unnamed symbol refs', () => {
    const doc = makeDoc({
      getSymbolRefId: () => 'sym-1',
      getSymbolName: () => 'Site header',
    })

    expect(
      resolveDragLabel(
        doc,
        { ...source, nodeType: NODE_TYPE_SYMBOL_REF },
        'Symbol',
      ),
    ).toBe('Site header')
  })

  it('uses the translated fallback for an unnamed symbol', () => {
    const doc = makeDoc({ getSymbolRefId: () => 'sym-1' })

    expect(
      resolveDragLabel(
        doc,
        { ...source, nodeType: NODE_TYPE_SYMBOL_REF },
        'Symbol',
      ),
    ).toBe('Symbol')
  })

  it('falls back to the node type when the symbol ref is dangling', () => {
    const doc = makeDoc({ getSymbolRefId: () => null })

    expect(
      resolveDragLabel(
        doc,
        { ...source, nodeType: NODE_TYPE_SYMBOL_REF },
        'Symbol',
      ),
    ).toBe(NODE_TYPE_SYMBOL_REF)
  })
})
