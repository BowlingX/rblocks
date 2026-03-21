import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { ThemeProvider } from '#ui/theme'
import { ComponentList } from './component-list'
import { mockComponentRegistry } from './component-list.fixtures'

/**
 * Displays a searchable grid of available CMS components with live previews.
 * Each component is rendered from its schema defaults inside a scaled iframe.
 */
const meta = {
  title: 'CMS/ComponentList',
  component: ComponentList,
  parameters: {
    a11y: { test: 'warn' },
    layout: 'centered',
  },
  decorators: [
    (Story) => (
      <ThemeProvider>
        <Story />
      </ThemeProvider>
    ),
  ],
} satisfies Meta<typeof ComponentList>

export default meta

type Story = StoryObj<typeof ComponentList>

/**
 * Default component list showing all available components in a 2-column grid
 */
export const Default: Story = {
  args: {
    registry: mockComponentRegistry,
    onSelect: fn(),
    style: { width: 480, height: 600 },
  },
}

/**
 * Narrow variant suitable for a sidebar panel
 */
export const Narrow: Story = {
  args: {
    registry: mockComponentRegistry,
    onSelect: fn(),
    style: { width: 320, height: 500 },
  },
}
