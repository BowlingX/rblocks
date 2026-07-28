import { Info } from 'lucide-react'

import preview from '#.storybook/preview'

import { Tooltip } from './tooltip.js'

/**
 * A tooltip component that displays contextual information on hover or focus
 */
const meta = preview.meta({
  title: 'UI/Tooltip',
  component: Tooltip,
  parameters: {
    layout: 'centered',
  },
})

/**
 * Basic tooltip with an information icon trigger
 */
export const Simple = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    open: true,
    trigger: <Info />,
    children: 'This is a helpful tooltip message.',
  },
})
