import { type ReactNode } from 'react'

import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import {
  type ComponentRegistry,
  type SchemaRegistry,
  createPageDocument,
} from '#cms'

import { testRegistry } from '../cms/__tests__/fixtures.js'
import {
  DocumentNavigation,
  useDocumentNavigation,
} from './document-navigation.jsx'

const registry = {} as ComponentRegistry<SchemaRegistry>

function makeRootWithSymbol(content = 'A') {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })
  const { symbolId } = doc.createSymbolFromNode(
    doc.addNode('root', 'text', { content }),
  )
  return { ydoc, doc, symbolId }
}

function renderNavigation(
  doc: ReturnType<typeof makeRootWithSymbol>['doc'],
  symbolStack: string[],
  onSymbolStackChange: (next: string[]) => void,
) {
  return renderHook(() => useDocumentNavigation(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <DocumentNavigation
        doc={doc}
        registry={registry}
        symbolStack={symbolStack}
        onSymbolStackChange={onSymbolStackChange}
      >
        {children}
      </DocumentNavigation>
    ),
  })
}

describe('DocumentNavigation symbol-removal fallback', () => {
  it('collapses to the base document when a stacked symbol is removed', () => {
    const { ydoc, doc, symbolId } = makeRootWithSymbol()
    const onSymbolStackChange = vi.fn()

    const { result } = renderNavigation(doc, [symbolId], onSymbolStackChange)

    expect(result.current?.stack).toHaveLength(2)
    expect(result.current?.currentDoc).not.toBe(doc)

    act(() => {
      ydoc.getMap('symbols').delete(symbolId)
    })

    expect(onSymbolStackChange).toHaveBeenCalledWith([])
  })

  it('ignores removal of a symbol that is not in the active path', () => {
    const { ydoc, doc, symbolId } = makeRootWithSymbol()
    const { symbolId: other } = doc.createSymbolFromNode(
      doc.addNode('root', 'text', { content: 'B' }),
    )
    const onSymbolStackChange = vi.fn()

    renderNavigation(doc, [symbolId], onSymbolStackChange)

    act(() => {
      ydoc.getMap('symbols').delete(other)
    })

    expect(onSymbolStackChange).not.toHaveBeenCalled()
  })
})
