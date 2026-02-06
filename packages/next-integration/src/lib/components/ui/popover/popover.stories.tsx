import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '../button/button';
import { Popover } from './popover';

/**
 * A popover component for displaying interactive content in a floating panel.
 */
const meta: Meta<typeof Popover> = {
  title: 'UI/Popover',
  component: Popover,
};

export default meta;

type Story = StoryObj<typeof Popover>;

/**
 * Basic popover with a button trigger, title, and description.
 */
export const Default: Story = {
  args: {
    renderTrigger: <Button>Open Popover</Button>,
    title: 'Settings',
    description: 'Configure your preferences',
    children: <p>Popover content goes here.</p>,
  },
};

/**
 * Popover without title or description, showing only content.
 */
export const ContentOnly: Story = {
  args: {
    renderTrigger: <Button>Click me</Button>,
    children: (
      <>
        <span>Option 1</span>
        <span>Option 2</span>
        <span>Option 3</span>
      </>
    ),
  },
};
