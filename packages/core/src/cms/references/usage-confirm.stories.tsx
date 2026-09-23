import { ApolloProvider } from '@apollo/client/react'
import { MemoryRouter } from 'react-router'
import { expect, fn, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { createStoryApolloClient } from '#cms/apollo/apollo.story-fixtures.js'

import {
  ASSET_USAGES,
  DOCUMENT_USAGES,
  SUBTREE_USAGES,
  failingUsagesHandler,
  nodeUsagesHandler,
  pendingUsagesHandler,
} from './references.story-fixtures.js'
import { UsageConfirm } from './usage-confirm.js'

const client = createStoryApolloClient()
const onConfirm = fn()
const onOpenChange = fn()

/** Delete confirmation that lists what still references the item; it warns but never blocks. */
const meta = preview.meta({
  title: 'CMS/References/UsageConfirm',
  component: UsageConfirm,
  parameters: { layout: 'fullscreen' },
  args: {
    nodeId: 'node-1',
    impact: 'asset' as const,
    open: true,
    onOpenChange,
    onConfirm,
    title: 'Delete "hero.jpg"?',
    description: 'The asset is removed from the library.',
    confirmLabel: 'Delete',
    variant: 'destructive' as const,
  },
  async beforeEach() {
    onConfirm.mockClear()
    onOpenChange.mockClear()
    await client.clearStore()
  },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <ApolloProvider client={client}>
          <Story />
        </ApolloProvider>
      </MemoryRouter>
    ),
  ],
})

/** Confirming waits until the usage check finished. */
export const Loading = meta.story({
  beforeEach({ msw }) {
    msw.use(pendingUsagesHandler)
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const confirm = await body.findByRole('button', { name: 'Delete' })
    await expect(confirm).toBeDisabled()
    await expect(confirm).toHaveAttribute('aria-busy', 'true')
  },
})

export const NoUsages = meta.story({
  beforeEach({ msw }) {
    msw.use(nodeUsagesHandler([]))
  },
})

export const WithUsages = meta.story({
  beforeEach({ msw }) {
    msw.use(nodeUsagesHandler(ASSET_USAGES))
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await body.findByText('Used in 3 places')
    await expect(body.getByRole('button', { name: 'Delete' })).toBeEnabled()
  },
})

/** A folder or page subtree adds a target column naming what each document references. */
export const SubtreeTargets = meta.story({
  args: {
    title: 'Delete folder "Brand"?',
    description: 'The folder and its assets are removed from the library.',
  },
  beforeEach({ msw }) {
    msw.use(nodeUsagesHandler(SUBTREE_USAGES))
  },
})

/** Links recover with a restore, symbol embeds do not; the notice names what applies. */
export const PageReferences = meta.story({
  args: {
    impact: 'document' as const,
    title: 'Delete "Pricing"?',
    description:
      'It moves to the trash together with its children and can be restored from there.',
  },
  beforeEach({ msw }) {
    msw.use(nodeUsagesHandler(DOCUMENT_USAGES))
  },
})

export const CheckFailed = meta.story({
  beforeEach({ msw }) {
    msw.use(failingUsagesHandler)
  },
})
