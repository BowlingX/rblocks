import { cleanup, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { IntlProvider } from 'react-intl'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, expect, test } from 'vitest'

import type { ComponentRegistry, PageDocument, SchemaRegistry } from '#cms'

import { useSymbolStackSync } from '#app/routes/editor/use-symbol-stack-sync.js'
import {
  createHarness,
  seed,
  symbolRow,
} from '#cms/symbol-tree/__tests__/apollo-harness.jsx'
import { DocumentNavigation } from '#editor/document-navigation.jsx'
import { Toast } from '#ui/toast'

import { WorkspaceBreadcrumb } from './workspace-breadcrumb.js'

afterEach(cleanup)

const HEADER = '11111111-1111-4111-8111-111111111111'
const LOGO = '22222222-2222-4222-8222-222222222222'

const ROWS = [
  symbolRow({ rowId: 'page', documentId: 'page-document', name: 'Page' }),
  symbolRow({ rowId: 'header', documentId: HEADER, name: 'Header' }),
  symbolRow({ rowId: 'logo', documentId: LOGO, name: 'Logo' }),
]

const DOC = {
  undoManager: null,
  getSymbolPageDoc: () => DOC,
  onSymbolDocReady: () => {},
  requestSymbols: () => {},
  offSymbolDocReady: () => {},
} as unknown as PageDocument<SchemaRegistry>
const REGISTRY = {} as ComponentRegistry<SchemaRegistry>
const notTrashed = () => false
const TARGET = { kind: 'symbol', treeRowId: 'page' } as const

function Workspace() {
  const { symbolStack, setSymbolStack } = useSymbolStackSync(TARGET, notTrashed)
  const { pathname, search } = useLocation()
  return (
    <DocumentNavigation
      doc={DOC}
      registry={REGISTRY}
      symbolStack={symbolStack}
      onSymbolStackChange={setSymbolStack}
    >
      <WorkspaceBreadcrumb />
      <output>{pathname + search}</output>
    </DocumentNavigation>
  )
}

function open(path: string) {
  const { client, wrapper: Apollo } = createHarness()
  seed(client, ROWS)
  render(
    <IntlProvider locale="en">
      <Apollo>
        <Toast.Provider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/symbols/:symbolTreeId/*" element={<Workspace />} />
            </Routes>
          </MemoryRouter>
        </Toast.Provider>
      </Apollo>
    </IntlProvider>,
  )
}

test('goes back through symbols to the variant that was open', async () => {
  open(`/symbols/page/${HEADER}/${LOGO}?v=winter`)

  await userEvent.click(screen.getByRole('button', { name: 'Header' }))
  expect(screen.getByRole('status')).toHaveTextContent(
    `/symbols/page/${HEADER}?v=winter`,
  )

  await userEvent.click(screen.getByRole('button', { name: 'Page' }))
  expect(screen.getByRole('status')).toHaveTextContent('/symbols/page?v=winter')
})
