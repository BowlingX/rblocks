import { Heart, Moon, Star, Sun } from 'lucide-react'
import { fn } from 'storybook/test'

import preview from '#.storybook/preview'

import { ToggleButton } from './toggle-button.js'

/**
 * A two-state button that can be on or off, optimized for icon content.
 */
const meta = preview.meta({
  title: 'UI/ToggleButton',
  component: ToggleButton,
  parameters: {
    layout: 'centered',
  },
  args: {
    onPressedChange: fn(),
  },
})

/**
 * Default toggle button with a heart icon
 */
export const Default = meta.story({
  args: {
    icon: <Heart />,
    'aria-label': 'Favorite',
  },
})

/**
 * Toggle button with different icons for pressed/unpressed states
 */
export const WithActiveIcon = meta.story({
  args: {
    icon: <Sun />,
    activeIcon: <Moon />,
    'aria-label': 'Toggle theme',
  },
})

/**
 * Toggle button in pressed state, without an `activeIcon`,
 * the button will receive an "active" background state
 */
export const Pressed = meta.story({
  args: {
    icon: <Star />,
    defaultPressed: true,
    'aria-label': 'Starred',
  },
})

/**
 * Disabled toggle button
 */
export const Disabled = meta.story({
  args: {
    icon: <Heart />,
    disabled: true,
    'aria-label': 'Favorite',
  },
})

/**
 * Disabled & Active toggle button
 */
export const ActiveDisabled = meta.story({
  args: {
    icon: <Heart />,
    disabled: true,
    defaultPressed: true,
    'aria-label': 'Favorite',
  },
})
