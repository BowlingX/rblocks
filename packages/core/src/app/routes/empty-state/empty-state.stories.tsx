import type { Meta, StoryObj } from '@storybook/react-vite'

import { EmptyState } from './empty-state.js'

const meta: Meta<typeof EmptyState> = {
  title: 'App/EmptyState',
  component: EmptyState,
  parameters: {
    layout: 'fullscreen',
  },
}

export default meta

type Story = StoryObj<typeof EmptyState>

export const Default: Story = {}
