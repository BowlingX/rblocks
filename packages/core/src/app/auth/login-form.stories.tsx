import { fn } from 'storybook/test'

import preview from '#.storybook/preview'

import { withAuthCardWidth } from './auth-card-story-decorator.js'
import { LoginForm } from './login-form.js'

const meta = preview.meta({
  title: 'Auth/LoginForm',
  component: LoginForm,
  parameters: {
    layout: 'centered',
  },
  decorators: [withAuthCardWidth],
})

/**
 * Credentials login form built on JsonForm.
 */
export const Default = meta.story({
  args: {
    onFormSubmit: fn(),
  },
})

/**
 * With a passkey sign-in alternative in the footer.
 */
export const WithPasskey = meta.story({
  args: {
    onFormSubmit: fn(),
    onPasskeySignIn: fn(),
  },
})

/**
 * With a "Forgot password?" entry point in the footer.
 */
export const WithForgotPassword = meta.story({
  args: {
    onFormSubmit: fn(),
    onForgotPassword: fn(),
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
