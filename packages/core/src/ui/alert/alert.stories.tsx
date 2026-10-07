import preview from '#.storybook/preview'
import { Button } from '#ui/button'

import { Alert } from './alert.js'

/**
 * Inline callout for confirmations, hints and errors. Variants color the
 * border, background tint and icon; destructive and warning alerts use an
 * assertive live region.
 */
const meta = preview.meta({
  title: 'UI/Alert',
  component: Alert,
  parameters: {
    layout: 'padded',
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['info', 'success', 'warning', 'destructive'] as const,
    },
  },
})

/**
 * Neutral informational message.
 */
export const Default = meta.story({
  args: {
    children: 'Your draft is synced automatically while you edit.',
  },
})

/**
 * Positive confirmation after an action.
 */
export const Success = meta.story({
  args: {
    variant: 'success',
    children:
      'We sent a confirmation link to your current address. The change takes effect after you confirm it there.',
  },
})

/**
 * Non-blocking warning.
 */
export const Warning = meta.story({
  args: {
    variant: 'warning',
    children: 'Your session expires in five minutes.',
  },
})

/**
 * Error state, announced assertively.
 */
export const Destructive = meta.story({
  args: {
    variant: 'destructive',
    children: 'This link is invalid or has expired.',
  },
})

/**
 * With a bold title above the message.
 */
export const WithTitle = meta.story({
  args: {
    variant: 'success',
    title: 'Confirmation email sent',
    children: 'Check your inbox to complete the change.',
  },
})

/**
 * Full-width strip for the top of a panel; only the bottom edge is drawn.
 */
export const Banner = meta.story({
  parameters: { layout: 'fullscreen' },
  args: {
    variant: 'warning',
    layout: 'banner',
    title: 'Password sign-in cannot be switched off yet',
    children: 'Enable at least one identity provider.',
  },
})

/** A trailing action sits at the end of the alert, centered against the message. */
export const WithAction = meta.story({
  parameters: { layout: 'fullscreen' },
  args: {
    layout: 'banner',
    children: 'Confirm it’s you to see where you’re signed in.',
    action: (
      <Button variant="secondary" size="sm">
        Confirm it’s you
      </Button>
    ),
  },
})
