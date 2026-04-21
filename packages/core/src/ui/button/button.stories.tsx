import type { Meta, StoryObj } from '@storybook/react-vite'

import { Plus, Trash2 } from 'lucide-react'

import { Button } from './button.js'

/**
 * A button component built on base-ui with variant and size support.
 */
const meta: Meta<typeof Button> = {
  title: 'UI/Button',
  component: Button,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['primary', 'secondary', 'ghost', 'muted'],
    },
    size: {
      control: 'select',
      options: ['sm', 'md'],
    },
  },
}

export default meta

type Story = StoryObj<typeof Button>

/**
 * Default button with secondary variant
 */
export const Default: Story = {
  args: {
    children: 'Button',
  },
}

/**
 * Primary button for main actions
 */
export const Primary: Story = {
  args: {
    variant: 'primary',
    children: 'Primary',
  },
}

/**
 * Secondary button for secondary actions
 */
export const Secondary: Story = {
  args: {
    variant: 'secondary',
    children: 'Secondary',
  },
}

/**
 * Ghost button for minimal UI
 */
export const Ghost: Story = {
  args: {
    variant: 'ghost',
    children: 'Ghost',
  },
}

/**
 * Muted button for de-emphasized actions
 */
export const Muted: Story = {
  args: {
    variant: 'muted',
    children: 'Muted',
  },
}

/**
 * Small size button
 */
export const Small: Story = {
  args: {
    size: 'sm',
    children: 'Small',
  },
}

/**
 * Button with start icon
 */
export const WithStartIcon: Story = {
  args: {
    startIcon: <Plus />,
    children: 'Add Item',
  },
}

/**
 * Button with end icon
 */
export const WithEndIcon: Story = {
  args: {
    endIcon: <Trash2 />,
    children: 'Delete',
  },
}

/**
 * Disabled button
 */
export const Disabled: Story = {
  args: {
    disabled: true,
    children: 'Disabled',
  },
}

/**
 * All variants side by side
 */
export const AllVariants: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
      <Button variant="primary">Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="muted">Muted</Button>
    </div>
  ),
}

/**
 * All sizes side by side
 */
export const AllSizes: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
      <Button size="sm">Small</Button>
      <Button size="md">Medium</Button>
    </div>
  ),
}
