import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Plus } from '@untitledui/icons/Plus';
import { Trash01 } from '@untitledui/icons/Trash01';
import Button from './button';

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
      options: ['primary', 'secondary', 'ghost'],
    },
    size: {
      control: 'select',
      options: ['sm', 'md'],
    },
  },
};

export default meta;

type Story = StoryObj<typeof Button>;

/**
 * Default button with secondary variant
 */
export const Default: Story = {
  args: {
    children: 'Button',
  },
};

/**
 * Primary button for main actions
 */
export const Primary: Story = {
  args: {
    variant: 'primary',
    children: 'Primary',
  },
};

/**
 * Secondary button for secondary actions
 */
export const Secondary: Story = {
  args: {
    variant: 'secondary',
    children: 'Secondary',
  },
};

/**
 * Ghost button for minimal UI
 */
export const Ghost: Story = {
  args: {
    variant: 'ghost',
    children: 'Ghost',
  },
};

/**
 * Small size button
 */
export const Small: Story = {
  args: {
    size: 'sm',
    children: 'Small',
  },
};

/**
 * Button with start icon
 */
export const WithStartIcon: Story = {
  args: {
    startIcon: <Plus />,
    children: 'Add Item',
  },
};

/**
 * Button with end icon
 */
export const WithEndIcon: Story = {
  args: {
    endIcon: <Trash01 />,
    children: 'Delete',
  },
};

/**
 * Icon-only button (square)
 */
export const IconOnly: Story = {
  args: {
    iconOnly: true,
    children: <Plus />,
    'aria-label': 'Add item',
  },
};

/**
 * Icon-only ghost button
 */
export const IconOnlyGhost: Story = {
  args: {
    variant: 'ghost',
    iconOnly: true,
    children: <Trash01 />,
    'aria-label': 'Delete item',
  },
};

/**
 * Disabled button
 */
export const Disabled: Story = {
  args: {
    disabled: true,
    children: 'Disabled',
  },
};

/**
 * All variants side by side
 */
export const AllVariants: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
      <Button variant="primary">Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="ghost">Ghost</Button>
    </div>
  ),
};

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
};
