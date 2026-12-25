import { HttpResponse } from 'msw/http'
import { MemoryRouter } from 'react-router'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { adminStoryDecorators } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  ADMIN_SESSION,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import { WorkspaceConfigProvider } from '#app/workspace-config.jsx'
import {
  mockFetchSubtreeQueryBlocks,
  mockFetchSymbolSubtreeQueryBlocks,
  mockFetchTemplateSubtreeQueryBlocks,
} from '#cms/static/__mocks__/msw.js'
import { EditorCanvasProvider } from '#editor/canvas'
import { DocumentNavigation } from '#editor/document-navigation.jsx'
import {
  EditorStoreProvider,
  getActiveEditorStore,
} from '#editor/editor-store-context.jsx'
import { createBannerDoc } from '#editor/stories/collab.story-fixtures.jsx'
import {
  storyComponentRegistry,
  storyRegistry,
} from '#editor/stories/dnd.story-fixtures.jsx'

import { AppShellLeftPanel } from './app-shell-left-panel.js'

const PAGES = ['Home', 'About us', 'Pricing', 'Journal', 'Contact', 'Imprint']

const treeRow = <T extends object>(name: string, index: number, fields: T) => ({
  rowId: name,
  parentId: null,
  slug: name.toLowerCase(),
  slugPath: name.toLowerCase(),
  orderIndex: `a${index}`,
  sortPath: `a${index}`,
  name,
  icon: null,
  documentId: `${name}-document`,
  ...fields,
})

const pagesHandler = mockFetchSubtreeQueryBlocks(() =>
  HttpResponse.json({
    data: {
      subtree: {
        __typename: 'DocumentTreeConnection',
        nodes: PAGES.map((name, index) =>
          treeRow(name, index, {
            __typename: 'PageNode' as const,
            nodeType: 'document' as const,
            type: null,
          }),
        ),
      },
    },
  }),
)

const symbolsHandler = mockFetchSymbolSubtreeQueryBlocks(() =>
  HttpResponse.json({
    data: {
      subtree: {
        __typename: 'SymbolTreeConnection',
        nodes: ['Header', 'Footer'].map((name, index) =>
          treeRow(name, index, {
            __typename: 'Symbol' as const,
            nodeType: 'symbol' as const,
          }),
        ),
      },
    },
  }),
)

const templatesHandler = mockFetchTemplateSubtreeQueryBlocks(() =>
  HttpResponse.json({
    data: { subtree: { __typename: 'TemplateTreeConnection', nodes: [] } },
  }),
)

const config = {
  schemaRegistry: storyRegistry,
  componentRegistry: storyComponentRegistry,
}

const doc = createBannerDoc('Intro', 'Teaser', 'Gallery', 'Quote')

/** The lists of documents with the open one's outline below them. */
const meta = preview.meta({
  title: 'App/AppShellLeftPanel',
  component: AppShellLeftPanel,
  parameters: { layout: 'fullscreen' },
  args: { doc } as { doc: typeof doc | null },
  beforeEach({ msw }) {
    window.localStorage.clear()
    msw.use(
      sessionHandler(ADMIN_SESSION),
      pagesHandler,
      symbolsHandler,
      templatesHandler,
    )
  },
  decorators: adminStoryDecorators,
  render: ({ doc: openDoc }) => (
    <MemoryRouter initialEntries={['/documents/Home']}>
      <WorkspaceConfigProvider value={config}>
        <EditorStoreProvider>
          <DocumentNavigation doc={openDoc} registry={storyComponentRegistry}>
            <EditorCanvasProvider>
              <div style={{ height: '100vh' }}>
                <AppShellLeftPanel />
              </div>
            </EditorCanvasProvider>
          </DocumentNavigation>
        </EditorStoreProvider>
      </WorkspaceConfigProvider>
    </MemoryRouter>
  ),
})

/** Selecting a node leaves the list of documents alone; the outline shows it. */
export const OpenDocument = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('treeitem', { name: /^About us/u })
    const node = await canvas.findByRole('treeitem', { name: /^Teaser/u })

    getActiveEditorStore().setState({
      selectedNodeId: doc.getChildren('root')[2]!,
    })
    await waitFor(() => expect(node).toHaveAttribute('aria-selected', 'true'))
    await expect(canvas.getByRole('tab', { name: 'Pages' })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    await userEvent.click(canvas.getByRole('tab', { name: 'Symbols' }))
    await canvas.findByRole('treeitem', { name: /^Footer/u })
    await expect(node).toBeVisible()
  },
})

function createSymbolDoc() {
  const symbolDoc = createBannerDoc('Intro')
  symbolDoc.addSymbolRef(
    'root',
    '0199a000-0000-7000-8000-000000000020',
    'Newsletter',
  )
  return symbolDoc
}

/** The outline sets a symbol off from the components beside it. */
export const SymbolInOutline = meta.story({
  args: { doc: createSymbolDoc() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const symbol = await canvas.findByRole('treeitem', { name: /^Newsletter/u })
    const component = canvas.getByRole('treeitem', { name: /^Intro/u })
    await expect(symbol).toHaveAttribute('data-tone', 'symbol')
    await expect(component).not.toHaveAttribute('data-tone')
  },
})

/** Adding a component stays in reach while the outline is folded. */
export const FoldedOutline = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('treeitem', { name: /^Teaser/u })
    await userEvent.click(canvas.getByRole('button', { name: 'Outline' }))
    await waitFor(() =>
      expect(
        canvas.queryByRole('treeitem', { name: /^Teaser/u }),
      ).not.toBeInTheDocument(),
    )
    await expect(window.localStorage.getItem('rblocks-outline-pane')).toBe(
      '0.45 closed',
    )
    getActiveEditorStore().getState().openAddComponent()
    await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'Add component',
    })
    await userEvent.keyboard('{Escape}')
  },
})

export const NoDocument = meta.story({ args: { doc: null } })
