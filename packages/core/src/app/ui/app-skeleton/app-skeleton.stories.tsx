import type { Meta, StoryObj } from '@storybook/react-vite'

import { AppSkeleton } from './app-skeleton.js'

const meta: Meta<typeof AppSkeleton> = {
  title: 'App/AppSkeleton',
  component: AppSkeleton,
  parameters: {
    layout: 'fullscreen',
  },
}

export default meta

type Story = StoryObj<typeof AppSkeleton>

export const Default: Story = {}
