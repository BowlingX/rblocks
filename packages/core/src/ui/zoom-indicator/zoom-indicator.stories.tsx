import { fn } from 'storybook/test'

import preview from '#.storybook/preview'

import { ZoomIndicator } from './zoom-indicator.js'

/**
 * A dropdown-style zoom indicator that displays the current zoom level
 * and provides quick access to zoom controls. Uses a select-like trigger
 * with Menubar-styled popup and items.
 */
const meta = preview.meta({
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
})

/**
 * Default zoom indicator at 100%
 */
export const Default = meta.story({
  args: {
    zoom: 100,
  },
})

/**
 * Zoom indicator showing a zoomed-in state
 */
export const ZoomedIn = meta.story({
  args: {
    zoom: 150,
  },
})

/**
 * Zoom indicator showing a zoomed-out state
 */
export const ZoomedOut = meta.story({
  args: {
    zoom: 50,
  },
})

/**
 * Disabled zoom indicator
 */
export const Disabled = meta.story({
  args: {
    zoom: 100,
    disabled: true,
  },
})
