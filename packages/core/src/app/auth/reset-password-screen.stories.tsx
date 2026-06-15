import { MemoryRouter } from 'react-router'
import { fn } from 'storybook/test'

import preview from '#.storybook/preview'

import { ResetPasswordScreen } from './reset-password-screen.js'

/**
 * Landing screen for better-auth's password-reset links. A valid link arrives
 * with a `token` and shows the new-password form; invalid or expired links
 * arrive with an `error` (or no token) and offer to re-request a link.
 */
const meta = preview.meta({
  title: 'Auth/ResetPasswordScreen',
  component: ResetPasswordScreen,
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
})

/**
 * Valid link — the new-password form is shown.
 */
export const WithToken = meta.story({
  args: {
    token: 'valid-token',
    onResetPassword: fn(),
    onRequestReset: fn(),
  },
})

/**
 * Invalid or expired link — offers to request a fresh one.
 */
export const InvalidLink = meta.story({
  args: {
    token: null,
    error: 'INVALID_TOKEN',
    onResetPassword: fn(),
    onRequestReset: fn(),
  },
})

/**
 * Opened without a token, e.g. a truncated link.
 */
export const MissingToken = meta.story({
  args: {
    token: null,
    onResetPassword: fn(),
    onRequestReset: fn(),
  },
})
