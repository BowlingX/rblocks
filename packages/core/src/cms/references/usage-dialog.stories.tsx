import { expect, fn, within } from 'storybook/test'

import preview from '#.storybook/preview'

import {
  ASSET_USAGES,
  DOCUMENT_USAGES,
  assetUsage,
  failingUsagesHandler,
  nodeUsagesHandler,
  pendingUsagesHandler,
  serveUsages,
  usagesStoryClient,
  withUsageProviders,
} from './references.story-fixtures.js'
import { UsageDialog } from './usage-dialog.js'

const onOpenChange = fn()

/** Where an asset is used, or which documents reference a page, with links into the editor. */
const meta = preview.meta({
  title: 'CMS/References/UsageDialog',
  component: UsageDialog,
  parameters: { layout: 'fullscreen' },
  args: {
    nodeId: 'node-1',
    variant: 'assetUsage' as const,
    name: 'hero.jpg',
    open: true,
    onOpenChange,
  },
  async beforeEach() {
    onOpenChange.mockClear()
    await usagesStoryClient.clearStore()
  },
  decorators: [withUsageProviders],
})

export const Loading = meta.story({
  beforeEach({ msw }) {
    msw.use(pendingUsagesHandler)
  },
})

export const Empty = meta.story({
  beforeEach({ msw }) {
    msw.use(nodeUsagesHandler([]))
  },
})

/** Links open the variant in the editor; modifier clicks open a new tab. */
export const AssetUsage = meta.story({
  beforeEach: serveUsages(ASSET_USAGES),
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const link = await body.findByRole('link', { name: 'Summer sale' })
    await expect(link.getAttribute('href')).toMatch(
      /^\/documents\/[\w-]+\?v=[\w-]+$/u,
    )
  },
})

export const ReferencedBy = meta.story({
  args: { variant: 'referencedBy' as const, name: 'Pricing' },
  beforeEach: serveUsages(DOCUMENT_USAGES),
})

/** Loads further pages when the grid scrolls to its end. */
export const Paginated = meta.story({
  beforeEach({ msw }) {
    msw.use(
      nodeUsagesHandler(
        Array.from({ length: 120 }, (_, index) =>
          assetUsage({
            name: `Page ${index + 1}`,
            slugPath: `pages/${index + 1}`,
          }),
        ),
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await body.findByText('50 of 120 references')
    await body.findByRole('button', { name: 'Copy loaded document IDs' })
    const scroller = body.getByRole('table').parentElement as HTMLElement
    scroller.scrollTop = scroller.scrollHeight
    await body.findByText('100 of 120 references')
  },
})

export const Error = meta.story({
  beforeEach({ msw }) {
    msw.use(failingUsagesHandler)
  },
})
