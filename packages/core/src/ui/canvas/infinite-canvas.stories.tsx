import type { Meta, StoryObj } from '@storybook/react-vite'

import { Button } from '#ui/button'

import { InfiniteCanvas } from './infinite-canvas.js'

const meta: Meta<typeof InfiniteCanvas> = {
  title: 'UI/Canvas',
  component: InfiniteCanvas,
  parameters: {
    layout: 'fullscreen',
  },
}

export default meta
type Story = StoryObj<typeof InfiniteCanvas>

export const Default: Story = {
  render: () => (
    <InfiniteCanvas center>
      <Button>This is a Button</Button>
    </InfiniteCanvas>
  ),
}
