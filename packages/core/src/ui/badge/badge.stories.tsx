import preview from '#.storybook/preview'

import { Badge } from './badge.js'

/**
 * Compact label pill for statuses and counts. Variants tint the pill using the
 * shared severity tokens (neutral, info, success, warning, destructive).
 */
const meta = preview.meta({
  title: 'UI/Badge',
  component: Badge,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'neutral',
        'info',
        'success',
        'warning',
        'destructive',
      ] as const,
    },
    shape: {
      control: 'inline-radio',
      options: ['square', 'pill'] as const,
    },
    solid: {
      control: 'boolean',
    },
  },
})

/**
 * Neutral label, used for generic metadata.
 */
export const Default = meta.story({
  args: {
    children: 'Draft',
  },
})

/**
 * Informational accent.
 */
export const Info = meta.story({
  args: {
    variant: 'info',
    children: 'Beta',
  },
})

/**
 * Positive state, e.g. the live/current version.
 */
export const Success = meta.story({
  args: {
    variant: 'success',
    children: 'Current',
  },
})

/**
 * Non-blocking warning state.
 */
export const Warning = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    variant: 'warning',
    children: 'Stale',
  },
})

/**
 * Error or destructive state.
 */
export const Destructive = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    variant: 'destructive',
    children: 'Removed',
  },
})

/**
 * Opaque fill, for badges placed on tinted surfaces where the translucent
 * default would lose contrast.
 */
export const Solid = meta.story({
  args: {
    variant: 'info',
    solid: true,
    children: 'Beta',
  },
})

/**
 * Rounded count indicator (`shape="pill"` + `solid`), e.g. the pending-changes
 * count on the publish button.
 */
export const Count = meta.story({
  args: {
    variant: 'info',
    shape: 'pill',
    solid: true,
    children: '3',
  },
})
