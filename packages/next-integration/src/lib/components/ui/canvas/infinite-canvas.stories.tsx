import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '../button';
import { InfiniteCanvas } from './infinite-canvas';

const meta: Meta<typeof InfiniteCanvas> = {
  title: 'UI/InfiniteCanvas',
  component: InfiniteCanvas,
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof InfiniteCanvas>;

export const Default: Story = {
  render: () => (
    <InfiniteCanvas center>
      <Button>This is a Button</Button>
    </InfiniteCanvas>
  ),
};
