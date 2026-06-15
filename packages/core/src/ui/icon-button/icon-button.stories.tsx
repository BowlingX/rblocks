import { GripVertical, Plus, Trash2, X } from 'lucide-react'

import preview from '#.storybook/preview'

import { IconButton } from './icon-button.js'

/**
 * A square button optimized for icons with proper centering and sizing.
 * Built on base-ui Button.
 */
const meta = preview.meta({
  title: 'UI/IconButton',
  component: IconButton,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['primary', 'secondary', 'ghost'],
    },
    size: {
      control: 'select',
      options: ['sm', 'md'],
    },
  },
})

/**
 * Default ghost icon button
 */
export const Default = meta.story({
  args: {
    children: <Plus />,
    'aria-label': 'Add item',
  },
})

/**
 * Primary icon button
 */
export const Primary = meta.story({
  args: {
    variant: 'primary',
    children: <Plus />,
    'aria-label': 'Add item',
  },
})

/**
 * Secondary icon button
 */
export const Secondary = meta.story({
  args: {
    variant: 'secondary',
    children: <Plus />,
    'aria-label': 'Add item',
  },
})

/**
 * Ghost icon button (default)
 */
export const Ghost = meta.story({
  args: {
    variant: 'ghost',
    children: <Trash2 />,
    'aria-label': 'Delete item',
  },
})

/**
 * Small icon button
 */
export const Small = meta.story({
  args: {
    size: 'sm',
    children: <X />,
    'aria-label': 'Close',
  },
})

/**
 * Medium icon button
 */
export const Medium = meta.story({
  args: {
    size: 'md',
    children: <X />,
    'aria-label': 'Close',
  },
})

/**
 * Disabled icon button
 */
export const Disabled = meta.story({
  args: {
    disabled: true,
    children: <Plus />,
    'aria-label': 'Add item',
  },
})

/**
 * Drag handle icon button (used in sortable lists)
 */
export const DragHandle = meta.story({
  args: {
    variant: 'ghost',
    size: 'sm',
    children: <GripVertical />,
    'aria-label': 'Drag to reorder',
  },
})

/**
 * All variants side by side
 */
export const AllVariants = meta.story({
  render: () => (
    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
      <IconButton variant="primary" aria-label="Primary">
        <Plus />
      </IconButton>
      <IconButton variant="secondary" aria-label="Secondary">
        <Plus />
      </IconButton>
      <IconButton variant="ghost" aria-label="Ghost">
        <Plus />
      </IconButton>
    </div>
  ),
})

/**
 * All sizes side by side
 */
export const AllSizes = meta.story({
  render: () => (
    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
      <IconButton size="sm" aria-label="Small">
        <Plus />
      </IconButton>
      <IconButton size="md" aria-label="Medium">
        <Plus />
      </IconButton>
    </div>
  ),
})
