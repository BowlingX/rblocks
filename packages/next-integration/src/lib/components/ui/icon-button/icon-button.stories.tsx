import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { DotsGrid } from '@untitledui/icons/DotsGrid';
import { Plus } from '@untitledui/icons/Plus';
import { Trash01 } from '@untitledui/icons/Trash01';
import { X } from '@untitledui/icons/X';
import { IconButton } from './icon-button';

/**
 * A square button optimized for icons with proper centering and sizing.
 * Built on base-ui Button.
 */
const meta: Meta<typeof IconButton> = {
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
};

export default meta;

type Story = StoryObj<typeof IconButton>;

/**
 * Default ghost icon button
 */
export const Default: Story = {
  args: {
    children: <Plus />,
    'aria-label': 'Add item',
  },
};

/**
 * Primary icon button
 */
export const Primary: Story = {
  args: {
    variant: 'primary',
    children: <Plus />,
    'aria-label': 'Add item',
  },
};

/**
 * Secondary icon button
 */
export const Secondary: Story = {
  args: {
    variant: 'secondary',
    children: <Plus />,
    'aria-label': 'Add item',
  },
};

/**
 * Ghost icon button (default)
 */
export const Ghost: Story = {
  args: {
    variant: 'ghost',
    children: <Trash01 />,
    'aria-label': 'Delete item',
  },
};

/**
 * Small icon button
 */
export const Small: Story = {
  args: {
    size: 'sm',
    children: <X />,
    'aria-label': 'Close',
  },
};

/**
 * Medium icon button
 */
export const Medium: Story = {
  args: {
    size: 'md',
    children: <X />,
    'aria-label': 'Close',
  },
};

/**
 * Disabled icon button
 */
export const Disabled: Story = {
  args: {
    disabled: true,
    children: <Plus />,
    'aria-label': 'Add item',
  },
};

/**
 * Drag handle icon button (used in sortable lists)
 */
export const DragHandle: Story = {
  args: {
    variant: 'ghost',
    size: 'sm',
    children: <DotsGrid />,
    'aria-label': 'Drag to reorder',
  },
};

/**
 * All variants side by side
 */
export const AllVariants: Story = {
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
};

/**
 * All sizes side by side
 */
export const AllSizes: Story = {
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
};
