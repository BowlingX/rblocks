import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { fn } from 'storybook/test';
import { ZoomIndicator } from './zoom-indicator';

/**
 * A dropdown-style zoom indicator that displays the current zoom level
 * and provides quick access to zoom controls. Uses a select-like trigger
 * with Menubar-styled popup and items.
 */
const meta: Meta<typeof ZoomIndicator> = {
  title: 'UI/ZoomIndicator',
  component: ZoomIndicator,
  parameters: {
    layout: 'centered',
  },
  args: {
    onZoomIn: fn(),
    onZoomOut: fn(),
    onZoomTo100: fn(),
    onZoomToFit: fn(),
  },
};

export default meta;

type Story = StoryObj<typeof ZoomIndicator>;

/**
 * Default zoom indicator at 100%
 */
export const Default: Story = {
  args: {
    zoom: 100,
  },
};

/**
 * Zoom indicator showing a zoomed-in state
 */
export const ZoomedIn: Story = {
  args: {
    zoom: 150,
  },
};

/**
 * Zoom indicator showing a zoomed-out state
 */
export const ZoomedOut: Story = {
  args: {
    zoom: 50,
  },
};

/**
 * Disabled zoom indicator
 */
export const Disabled: Story = {
  args: {
    zoom: 100,
    disabled: true,
  },
};
