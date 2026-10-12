import { expect, fn, within } from 'storybook/test'

import preview from '#.storybook/preview'

import {
  ASSET_USAGES,
  DOCUMENT_USAGES,
  SUBTREE_USAGES,
  failingUsagesHandler,
  fromPost,
  itemUsage,
  itemUsagesHandler,
  nodeUsagesHandler,
  pendingUsagesHandler,
  serveUsages,
  withUsageProviders,
} from './references.story-fixtures.js'
import { UsageConfirm } from './usage-confirm.js'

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
  beforeEach() {
    onConfirm.mockClear()
    onOpenChange.mockClear()
  },
  decorators: [withUsageProviders],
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
  beforeEach: serveUsages(ASSET_USAGES),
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
  beforeEach: serveUsages(SUBTREE_USAGES),
})

/** Links recover with a restore, symbol embeds do not; the notice names what applies. */
export const PageReferences = meta.story({
  args: {
    impact: 'document' as const,
    title: 'Delete "Pricing"?',
    description:
      'It moves to the trash together with its children and can be restored from there.',
  },
  beforeEach: serveUsages(DOCUMENT_USAGES),
})

/** A collection item lists the pages and items that reference it; they keep the reference and show it as missing. */
export const ItemReferences = meta.story({
  args: {
    nodeId: undefined,
    impact: undefined,
    itemIds: ['item-1'],
    title: 'Delete "News"?',
    description: 'The item goes offline with the next publish.',
  },
  beforeEach({ msw }) {
    msw.use(
      itemUsagesHandler([
        itemUsage({ name: 'Home', slugPath: 'home', inPublished: true }),
        fromPost(itemUsage({ name: '', slugPath: '' }), 'Hello world'),
      ]),
    )
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await body.findByText('Used in 2 places')
    await expect(body.getByText('Hello world')).toBeVisible()
    await expect(body.getByText('posts')).toBeVisible()
  },
})

export const CheckFailed = meta.story({
  beforeEach({ msw }) {
    msw.use(failingUsagesHandler)
  },
})
