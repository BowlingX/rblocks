import { HttpResponse } from 'msw/http'
import { expect, fn, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { StoryApolloProvider } from '#cms/apollo/apollo-provider.story-fixtures.jsx'
import { mockDocumentPublishHistoryDiffQueryBlocks } from '#cms/static/__mocks__/msw.js'

import { HistoryDiffDialog } from './history-diff-dialog.js'

const VERSION = {
  __typename: 'DocumentPublishHistory' as const,
  rowId: 'history-2',
  createdAt: '2026-06-12T12:00:00Z',
  content: { root: [{ type: 'heading', text: 'About us' }] },
  metadata: { name: 'About us', type: 'page' },
  previous: {
    __typename: 'DocumentPublishHistory' as const,
    rowId: 'history-1',
    createdAt: '2026-06-10T09:00:00Z',
    content: { root: [{ type: 'heading', text: 'About' }] },
    metadata: { name: 'About', type: 'page' },
  },
}

/** A published version against the one before it, content and metadata side by side. */
const meta = preview.meta({
  title: 'Editor / History / HistoryDiffDialog',
  component: HistoryDiffDialog,
  args: { historyId: 'history-2', open: true, onOpenChange: fn() },
  decorators: [
    (Story) => (
      <StoryApolloProvider>
        <Story />
      </StoryApolloProvider>
    ),
  ],
})

export const SecondVersion = meta.story({
  beforeEach({ msw }) {
    msw.use(
      mockDocumentPublishHistoryDiffQueryBlocks(() =>
        HttpResponse.json({ data: { documentPublishHistory: VERSION } }),
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const dialog = await body.findByRole('dialog', { name: 'Version changes' })
    await within(dialog).findByText(/Changes since the version from/u)
    await waitFor(
      () => {
        const host = dialog.querySelector('diffs-container')
        expect(host?.shadowRoot?.textContent ?? '').toContain('About us')
      },
      { timeout: 10_000 },
    )
  },
})

/** The first published version has nothing before it. */
export const FirstVersion = meta.story({
  args: { historyId: 'history-1' },
  beforeEach({ msw }) {
    msw.use(
      mockDocumentPublishHistoryDiffQueryBlocks(() =>
        HttpResponse.json({
          data: {
            documentPublishHistory: {
              ...VERSION.previous,
              previous: null,
            },
          },
        }),
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const dialog = await body.findByRole('dialog', { name: 'Version changes' })
    await within(dialog).findByText('First published version')
  },
})
