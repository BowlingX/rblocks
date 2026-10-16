import { expect, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { PublishReferenceWarnings } from './publish-reference-warnings.js'
import {
  fromPost,
  itemUsage,
  publishWarningsHandler,
  trashedDocumentUsage,
  withUsageProviders,
} from './references.story-fixtures.js'

const SELECTION = { opIds: null, excludeOpIds: null }

/** Publish form warnings for content that references items which will not be live after the publish. */
const meta = preview.meta({
  title: 'CMS/References/PublishReferenceWarnings',
  component: PublishReferenceWarnings,
  args: { publishId: 'publish-1', selection: SELECTION },
  decorators: [withUsageProviders],
})

export const Warnings = meta.story({
  beforeEach({ msw }) {
    msw.use(
      publishWarningsHandler([
        itemUsage({ name: 'Home', slugPath: 'home' }, 'News'),
        itemUsage({ name: 'About', slugPath: 'about' }, 'Guides'),
        fromPost(itemUsage({ name: '', slugPath: '' }), 'Hello world'),
      ]),
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(
      '3 references point to content that will not be live',
    )
    await expect(canvas.getByText('About → Guides')).toBeVisible()
    await expect(canvas.getByText('Hello world → News')).toBeVisible()
  },
})

/** A symbol in the Trash is named by the name it had in the symbol tree. */
export const TrashedSymbol = meta.story({
  beforeEach({ msw }) {
    msw.use(
      publishWarningsHandler([
        trashedDocumentUsage(
          { name: 'Homepage', slugPath: '' },
          { name: 'Header', slugPath: 'header', tree: 'symbol' },
          'symbol',
        ),
      ]),
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Homepage → Header')).toBeVisible()
  },
})

/** Past the references it loads, the warning counts them as more. */
export const ManyWarnings = meta.story({
  beforeEach({ msw }) {
    msw.use(
      publishWarningsHandler(
        Array.from({ length: 51 }, (_, index) =>
          itemUsage({ name: `Page ${index}`, slugPath: `page-${index}` }),
        ),
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(
      'More than 50 references point to content that will not be live',
    )
    await expect(canvas.getByText('And more')).toBeVisible()
  },
})
