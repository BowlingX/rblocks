import preview from '#.storybook/preview'

import { CanvasSkeleton } from './canvas-skeleton.js'

const meta = preview.meta({
  title: 'Editor/CanvasSkeleton',
  component: CanvasSkeleton,
  parameters: { layout: 'fullscreen' },
  args: { framePadding: () => ({ top: 88, right: 16, bottom: 16, left: 16 }) },
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', height: '100vh' }}>
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({})
