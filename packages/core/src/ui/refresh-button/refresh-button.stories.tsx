import type { Meta, StoryObj } from '@storybook/react-vite'

import { RefreshButton } from './refresh-button.js'

/**
 * A refresh icon button that spins while loading.
 * Shows an accent dot indicator when data is stale.
 */
const meta: Meta<typeof RefreshButton> = {
  title: 'UI/RefreshButton',
  component: RefreshButton,
  parameters: { layout: 'centered' },
  argTypes: {
    loading: { control: 'boolean' },
    stale: { control: 'boolean' },
    size: { control: 'select', options: ['sm', 'md'] },
  },
}

export default meta

type Story = StoryObj<typeof RefreshButton>

/** Idle state */
export const Default: Story = {
  args: { loading: false, stale: false },
}

/** Loading — the icon spins continuously */
export const Loading: Story = {
  args: { loading: true },
}

/** Stale — accent dot with tooltip */
export const Stale: Story = {
  args: { stale: true },
}
