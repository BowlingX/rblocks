import preview from '#.storybook/preview'

import { StatusIndicator } from './status-indicator.js'

const meta = preview.meta({
  title: 'UI/StatusIndicator',
  component: StatusIndicator,
  parameters: {
    layout: 'centered',
    a11y: { test: 'error' },
  },
  argTypes: {
    tone: {
      control: 'select',
      options: ['idle', 'busy', 'ok', 'warn'] as const,
    },
  },
})

/** Steady, all-good state — green dot. */
export const Ok = meta.story({
  args: { tone: 'ok', label: 'Saved' },
})

/** Work in progress — pulsing primary dot. */
export const Busy = meta.story({
  args: { tone: 'busy', label: 'Saving…' },
})

/** Something needs attention — amber dot. */
export const Warn = meta.story({
  args: { tone: 'warn', label: 'Offline' },
})

/** Inert / empty — muted dot. */
export const Idle = meta.story({
  args: { tone: 'idle', label: 'No document' },
})

/** Optional secondary text rendered after a `·` separator. */
export const WithDetail = meta.story({
  args: {
    tone: 'warn',
    label: 'Offline',
    detail: 'Changes saved locally',
  },
})

/** Busy + detail — e.g. a reconnect attempt mid-action. */
export const BusyWithDetail = meta.story({
  args: {
    tone: 'busy',
    label: 'Connecting…',
    detail: 'Attempt 3 of 5',
  },
})
