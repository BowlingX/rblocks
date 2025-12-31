import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import Tooltip from './tooltip'
import InformationCircleIcon from '@heroicons/react/24/solid/InformationCircleIcon'
import QuestionMarkCircleIcon from '@heroicons/react/24/solid/QuestionMarkCircleIcon'
import ExclamationTriangleIcon from '@heroicons/react/24/solid/ExclamationTriangleIcon'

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
      <InformationCircleIcon className="size-5 cursor-help text-gray-500 dark:text-neutral-400" />
    ),
    children:
      'This is a helpful tooltip message. This is very cool, and whats up... anad asod a iasodjo iasjdisdjsijdisjdsijdijss wasserschalteanlage',
  },
}
