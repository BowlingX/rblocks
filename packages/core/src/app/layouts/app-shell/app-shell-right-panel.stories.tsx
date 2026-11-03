import { MemoryRouter } from 'react-router'
import { expect, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { OpenDocumentContext } from '#app/document-session/open-document-context.js'
import { EditorStoreProvider } from '#editor/editor-store-context.jsx'

import { AppShellRightPanel } from './app-shell-right-panel.js'

const openDocument = {
  target: {
    treeRowId: 'open-row',
    kind: 'document',
    documentId: 'open-document',
    variantId: 'open-variant',
  },
  doc: null,
  externalDataStore: undefined,
  ready: false,
} as const

/** The inspector of the document open in the editor. */
const meta = preview.meta({
  title: 'App/AppShellRightPanel',
  parameters: { layout: 'fullscreen' },
})

/** While a newly opened symbol loads, the tabs still belong to the open document. */
export const WhileSwitching = meta.story({
  render: () => (
    <MemoryRouter initialEntries={['/symbols/next-row']}>
      <EditorStoreProvider>
        <OpenDocumentContext value={openDocument}>
          <AppShellRightPanel />
        </OpenDocumentContext>
      </EditorStoreProvider>
    </MemoryRouter>
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('tab', { name: 'Document' }),
    ).toBeVisible()
  },
})
