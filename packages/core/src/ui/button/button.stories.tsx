import { Plus } from 'lucide-react'

import preview from '#.storybook/preview'

import { Button } from './button.js'

/**
 * A button component built on base-ui with variant and size support.
 */
const meta = preview.meta({
  title: 'UI/Button',
  component: Button,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['primary', 'secondary', 'ghost', 'muted', 'danger'],
    },
    size: {
      control: 'select',
      options: ['sm', 'md'],
    },
  },
})

/**
 * Default button with secondary variant
 */
export const Default = meta.story({
  args: {
    children: 'Button',
  },
})

/**
 * Primary button for main actions
 */
export const Primary = meta.story({
  args: {
    variant: 'primary',
    children: 'Primary',
  },
})

/**
 * Secondary button for secondary actions
 */
export const Secondary = meta.story({
  args: {
    variant: 'secondary',
    children: 'Secondary',
  },
})

/**
 * Ghost button for minimal UI
 */
export const Ghost = meta.story({
  args: {
    variant: 'ghost',
    children: 'Ghost',
  },
})

/**
 * Muted button for de-emphasized actions
 */
export const Muted = meta.story({
  args: {
    variant: 'muted',
    children: 'Muted',
  },
})

/**
 * Danger button for destructive actions (delete, unpublish, etc.)
 */
export const Danger = meta.story({
  args: {
    variant: 'danger',
    children: 'Unpublish',
  },
})

/**
 * Small size button
 */
export const Small = meta.story({
  args: {
    size: 'sm',
    children: 'Small',
  },
})

/**
 * Button with start icon
 */
export const WithStartIcon = meta.story({
  args: {
    startIcon: <Plus />,
    children: 'Add Item',
  },
})

/**
 * Disabled button
 */
export const Disabled = meta.story({
  args: {
    disabled: true,
    children: 'Disabled',
  },
})

/**
 * All variants side by side
 */
export const AllVariants = meta.story({
  render: () => (
    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
      <Button variant="primary">Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="muted">Muted</Button>
      <Button variant="danger">Danger</Button>
    </div>
  ),
})

/**
 * All sizes side by side
 */
export const AllSizes = meta.story({
  render: () => (
    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
      <Button size="sm">Small</Button>
      <Button size="md">Medium</Button>
    </div>
  ),
})
