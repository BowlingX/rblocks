import preview from '#.storybook/preview'
import { Button } from '#ui/button'

import { Dropzone } from './dropzone.js'

/**
 * Presentational drop surface for file uploads. The drag/drop and file-picker
 * behavior is wired externally (e.g. Uppy's headless hooks); the component
 * only visualizes the affordance and its `dragging`/`disabled` states.
 */
const meta = preview.meta({
  title: 'UI/Dropzone',
  component: Dropzone,
  parameters: { layout: 'padded' },
  argTypes: {
    dragging: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
})

/**
 * Idle affordance with the default icon and prompt.
 */
export const Default = meta.story({
  args: {},
})

/**
 * With an action slot, typically the browse-files button.
 */
export const WithAction = meta.story({
  args: {
    action: (
      <Button variant="secondary" size="sm">
        Browse files
      </Button>
    ),
  },
})

/**
 * Highlight while a drag hovers over the surface.
 */
export const Dragging = meta.story({
  args: { dragging: true },
})

/**
 * Disabled surface, e.g. while the upload target is unavailable.
 */
export const Disabled = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: { disabled: true },
})
