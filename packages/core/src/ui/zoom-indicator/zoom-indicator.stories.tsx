import { expect, fn, within } from 'storybook/test'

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
  argTypes: {
    zoom: { control: 'text' },
  },
})

/**
 * Default zoom indicator at 100%
 */
export const Default = meta.story({
  args: {
    zoom: '100%',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('button', { name: '100%' }),
    ).toHaveTextContent('100%')
  },
})

/**
 * Zoom slot rendering an arbitrary ReactNode instead of a number
 */
export const NodeReadout = meta.story({
  args: {
    zoom: <span>42%</span>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: '42%' })).toHaveTextContent(
      '42%',
    )
  },
})

/**
 * Zoom indicator showing a zoomed-in state
 */
export const ZoomedIn = meta.story({
  args: {
    zoom: '150%',
  },
})

/**
 * Zoom indicator showing a zoomed-out state
 */
export const ZoomedOut = meta.story({
  args: {
    zoom: '50%',
  },
})

/**
 * Disabled zoom indicator
 */
export const Disabled = meta.story({
  args: {
    zoom: '100%',
    disabled: true,
  },
})
