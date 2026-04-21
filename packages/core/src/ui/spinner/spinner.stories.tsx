import type { Meta, StoryObj } from '@storybook/react-vite'

import { Spinner } from './spinner.js'

/**
 * A simple loading spinner indicator.
 */
const meta: Meta<typeof Spinner> = {
  title: 'UI/Spinner',
  component: Spinner,
  parameters: {
    a11y: { test: 'error' },
  },
}

export default meta

type Story = StoryObj<typeof Spinner>

export const Small: Story = {
  args: {
    size: 'sm',
  },
}

export const Medium: Story = {
  args: {
    size: 'md',
  },
}
