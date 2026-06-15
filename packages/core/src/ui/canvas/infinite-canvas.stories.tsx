import preview from '#.storybook/preview'
import { Button } from '#ui/button'

import { InfiniteCanvas } from './infinite-canvas.js'

const meta = preview.meta({
  title: 'UI/Canvas',
  component: InfiniteCanvas,
  parameters: {
    layout: 'fullscreen',
  },
})

export const Default = meta.story({
  render: () => (
    <InfiniteCanvas center>
      <Button>This is a Button</Button>
    </InfiniteCanvas>
  ),
})
