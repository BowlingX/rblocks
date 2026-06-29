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

/**
 * `tone="current"` inherits the surrounding text color so the spinner stays
 * legible on colored surfaces (e.g. inside a primary button).
 */
export const OnColoredSurface = meta.story({
  args: {
    size: 'sm',
    tone: 'current',
  },
  decorators: [
    (Story) => (
      <div
        style={{
          display: 'inline-flex',
          padding: '0.5rem',
          borderRadius: 'var(--blocks-radius-sm)',
          background: 'var(--blocks-primary)',
          color: 'var(--blocks-primary-foreground)',
        }}
      >
        <Story />
      </div>
    ),
  ],
})
