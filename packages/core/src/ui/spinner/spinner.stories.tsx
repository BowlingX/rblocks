import preview from '#.storybook/preview'

import { Spinner } from './spinner.js'

/**
 * A simple loading spinner indicator.
 */
const meta = preview.meta({
  title: 'UI/Spinner',
  component: Spinner,
  parameters: {
    a11y: { test: 'error' },
  },
})

export const Small = meta.story({
  args: {
    size: 'sm',
  },
})

export const Medium = meta.story({
  args: {
    size: 'md',
  },
})
