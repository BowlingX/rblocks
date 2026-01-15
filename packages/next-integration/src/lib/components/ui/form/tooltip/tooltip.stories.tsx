import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import Tooltip from './tooltip'
import { InfoCircle } from '@untitledui/icons/InfoCircle'

/**
 * A tooltip component that displays contextual information on hover or focus
 */
const meta: Meta<typeof Tooltip> = {
  title: 'UI/Form/Tooltip',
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
    trigger: (
      <InfoCircle />
    ),
    children: 'This is a helpful tooltip message.',
  },
}
