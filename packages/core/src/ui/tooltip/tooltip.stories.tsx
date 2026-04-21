import type { Meta, StoryObj } from '@storybook/react-vite'

import { Info } from 'lucide-react'

import { Tooltip } from './tooltip.js'

/**
 * A tooltip component that displays contextual information on hover or focus
 */
const meta: Meta<typeof Tooltip> = {
  title: 'UI/Tooltip',
  component: Tooltip,
  parameters: {
    layout: 'centered',
  },
}

export default meta

type Story = StoryObj<typeof Tooltip>

/**
 * Basic tooltip with an information icon trigger
 */
export const Simple: Story = {
  args: {
    open: true,
    trigger: <Info />,
    children: 'This is a helpful tooltip message.',
  },
}
