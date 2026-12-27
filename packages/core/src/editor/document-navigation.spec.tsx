import { act } from 'react'

import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import * as Y from 'yjs'

import {
  type ComponentRegistry,
  createPageDocument,
  type SchemaRegistry,
} from '#cms'
import { testRegistry } from '#cms/__tests__/fixtures.js'

import {
  DocumentNavigation,
  useDocumentNavigation,
} from './document-navigation.js'

function ShownSymbol() {
  const navigation = useDocumentNavigation()
  return (
    <output>
      {navigation?.loadingSymbol
        ? 'loading'
        : navigation?.stack.at(-1)?.symbolId}
    </output>
  )
}

it('loads a symbol the URL names although the page no longer references it', () => {
  using stored = createPageDocument({
    ydoc: new Y.Doc(),
    registry: testRegistry,
  })
  const { symbolId, refNodeId } = stored.createSymbolFromNode(
    stored.addNode('root', 'text', { content: 'A' }),
  )
  stored.deleteNode(refNodeId)
  using opened = createPageDocument({
    ydoc: new Y.Doc(),
    registry: testRegistry,
  })
  render(
    <DocumentNavigation
      doc={opened}
      registry={{} as ComponentRegistry<SchemaRegistry>}
      symbolStack={[symbolId]}
    >
      <ShownSymbol />
    </DocumentNavigation>,
  )

  act(() => Y.applyUpdate(opened.ydoc, Y.encodeStateAsUpdate(stored.ydoc)))
  const symbolDoc = opened.getSymbolDoc(symbolId)!
  expect(symbolDoc.shouldLoad).toBe(true)
  expect(screen.getByRole('status')).toHaveTextContent('loading')

  act(() =>
    Y.applyUpdate(
      symbolDoc,
      Y.encodeStateAsUpdate(stored.getSymbolDoc(symbolId)!),
    ),
  )
  expect(screen.getByRole('status')).toHaveTextContent(symbolId)
})
