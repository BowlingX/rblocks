import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import Popover from './popover';

/**
 * A popover component for displaying interactive content in a floating panel
 */
const meta: Meta<typeof Popover> = {
  title: 'UI/Popover',
  component: Popover,
};

export default meta;

type Story = StoryObj<typeof Popover>;

/**
 * Basic popover with a button trigger
 */
export const Default: Story = {
  args: {
    trigger: <button type="button">Open Popover</button>,
    title: 'Settings',
    description: 'Configure your preferences',
    children: <p>Popover content goes here.</p>,
  },
};

/**
 * Popover without title or description
 */
export const ContentOnly: Story = {
  args: {
    trigger: <button type="button">Click me</button>,
    children: (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <span>Option 1</span>
        <span>Option 2</span>
        <span>Option 3</span>
      </div>
    ),
  },
};
