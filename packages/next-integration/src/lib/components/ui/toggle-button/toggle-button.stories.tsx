import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Heart } from '@untitledui/icons/Heart';
import { HeartCircle } from '@untitledui/icons/HeartCircle';
import { Moon02 } from '@untitledui/icons/Moon02';
import { Star01 } from '@untitledui/icons/Star01';
import { Sun } from '@untitledui/icons/Sun';
import { fn } from 'storybook/test';
import { ToggleButton } from './toggle-button';

/**
 * A two-state button that can be on or off, optimized for icon content.
 */
const meta: Meta<typeof ToggleButton> = {
  title: 'UI/ToggleButton',
  component: ToggleButton,
  parameters: {
    layout: 'centered',
  },
  args: {
    onPressedChange: fn(),
  },
};

export default meta;

type Story = StoryObj<typeof ToggleButton>;

/**
 * Default toggle button with a heart icon
 */
export const Default: Story = {
  args: {
    icon: <Heart />,
    'aria-label': 'Favorite',
  },
};

/**
 * Toggle button with different icons for pressed/unpressed states
 */
export const WithActiveIcon: Story = {
  args: {
    icon: <Sun />,
    activeIcon: <Moon02 />,
    'aria-label': 'Toggle theme',
  },
};

/**
 * Toggle button in pressed state, without an `activeIcon`,
 * the button will receive an "active" background state
 */
export const Pressed: Story = {
  args: {
    icon: <Star01 />,
    defaultPressed: true,
    'aria-label': 'Starred',
  },
};

/**
 * Disabled toggle button
 */
export const Disabled: Story = {
  args: {
    icon: <Heart />,
    disabled: true,
    'aria-label': 'Favorite',
  },
};

/**
 * Disabled & Active toggle button
 */
export const ActiveDisabled: Story = {
  args: {
    icon: <Heart />,
    disabled: true,
    defaultPressed: true,
    'aria-label': 'Favorite',
  },
};
