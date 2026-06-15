import { fn } from 'storybook/test'

import preview from '#.storybook/preview'

import { withAuthCardWidth } from './auth-card-story-decorator.js'
import { ForgotPasswordForm } from './forgot-password-form.js'

const meta = preview.meta({
  title: 'Auth/ForgotPasswordForm',
  component: ForgotPasswordForm,
  parameters: {
    layout: 'centered',
  },
  decorators: [withAuthCardWidth],
})

/**
 * Email entry form that requests a password-reset link.
 */
export const Default = meta.story({
  args: {
    onFormSubmit: fn(),
  },
})

/**
 * With a back button returning to the login form.
 */
export const WithBack = meta.story({
  args: {
    onFormSubmit: fn(),
    onBack: fn(),
  },
})

/**
 * Neutral confirmation after the request — identical whether or not an
 * account exists for the address.
 */
export const Sent = meta.story({
  args: {
    onFormSubmit: fn(),
    sent: true,
  },
})

/**
 * Submitting state disables the submit button.
 */
export const Submitting = meta.story({
  args: {
    onFormSubmit: fn(),
    submitting: true,
  },
})
