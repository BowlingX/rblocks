import preview from '#.storybook/preview'

import { CollectionsSkeleton } from './collections-skeleton.js'

const meta = preview.meta({
  title: 'CMS/Collections/CollectionsSkeleton',
  component: CollectionsSkeleton,
  parameters: { layout: 'fullscreen' },
  args: { collections: 4 },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh' }}>
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({})
